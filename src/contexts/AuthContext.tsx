"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAdditionalUserInfo,
  getRedirectResult,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import { Capacitor } from "@capacitor/core";
import { getFirebaseAuth, getFirebaseDb, isFirebaseConfigured } from "@/lib/firebase/client";
import {
  NATIVE_GOOGLE_UNAVAILABLE_MESSAGE,
  chooseGoogleSignInStrategy,
  isPluginUnimplementedError,
} from "@/lib/native-auth";
import type { UserProfile } from "@/lib/types";
import { PostHogIdentify } from "@/components/analytics/PostHogIdentify";
import { PostAuthRedirectHandler } from "@/components/auth/PostAuthRedirectHandler";
import { AccountSessionSync } from "@/components/auth/AccountSessionSync";
import { NativePushRegistrar } from "@/components/native/NativePushRegistrar";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  configured: boolean;
  signInWithGoogle: () => Promise<{ isNewUser: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function shouldFallBackToRedirect(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("code" in error)) return false;
  const code = String((error as { code?: unknown }).code ?? "");
  return (
    code === "auth/popup-blocked" ||
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request" ||
    code === "auth/operation-not-supported-in-this-environment"
  );
}

/**
 * Native Google Sign-In (supports passkeys). WebAuthn/passkeys do not work
 * inside WKWebView, so the iOS shell must use the Google Sign-In SDK and then
 * bridge the idToken into Firebase JS Auth for the loaded website.
 */
async function signInWithGoogleNative(): Promise<{ isNewUser: boolean }> {
  const { FirebaseAuthentication } = await import(
    "@capacitor-firebase/authentication"
  );
  let native;
  try {
    native = await FirebaseAuthentication.signInWithGoogle({
      skipNativeAuth: true,
    });
  } catch (error) {
    if (isPluginUnimplementedError(error)) {
      throw new Error(NATIVE_GOOGLE_UNAVAILABLE_MESSAGE);
    }
    throw error;
  }
  const idToken = native.credential?.idToken;
  if (!idToken) {
    throw new Error("Google sign-in did not return an ID token.");
  }
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(getFirebaseAuth(), credential);
  return { isNewUser: getAdditionalUserInfo(result)?.isNewUser === true };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const configured = isFirebaseConfigured();

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    let cancelled = false;
    let redirectSettled = false;
    let latestUser: User | null = null;

    const markSignedOutIfReady = () => {
      // Only clear loading on signed-out. Signed-in waits for the profile
      // listener so PostAuthRedirect does not briefly treat new users as
      // incomplete before Firestore responds.
      if (!cancelled && redirectSettled && !latestUser) {
        setProfile(null);
        setLoading(false);
      }
    };

    // Must resolve before treating a null auth state as "logged out".
    // Otherwise redirect returns briefly look signed-out and RequireAuth
    // bounces users to /login.
    void getRedirectResult(auth)
      .catch((error) => {
        console.error("Google redirect sign-in failed:", error);
      })
      .finally(() => {
        redirectSettled = true;
        if (!cancelled) {
          setUser(latestUser);
          markSignedOutIfReady();
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      latestUser = nextUser;
      if (cancelled) return;

      setUser(nextUser);
      if (nextUser) {
        // Keep loading true until profile snapshot arrives.
        return;
      }

      markSignedOutIfReady();
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [configured]);

  useEffect(() => {
    if (!user || !configured) return;

    const db = getFirebaseDb();
    const ref = doc(db, "users", user.uid);

    const unsubscribe = onSnapshot(
      ref,
      (snapshot) => {
        setProfile(snapshot.exists() ? (snapshot.data() as UserProfile) : null);
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load user profile:", error);
        setProfile(null);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [user, configured]);

  const signInWithGoogle = useCallback(async () => {
    const strategy = chooseGoogleSignInStrategy(Capacitor);
    if (strategy === "native") {
      return signInWithGoogleNative();
    }
    if (strategy === "native-unavailable") {
      // Older app builds lack the plugin. In-WebView Google OAuth is blocked by
      // Google and breaks passkeys, so ask for an update instead of trying it.
      throw new Error(NATIVE_GOOGLE_UNAVAILABLE_MESSAGE);
    }

    // Web: prefer popup (reliable on Next.js desktop/mobile Safari).
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    // Always show the account chooser — otherwise Google silently reuses the
    // last session and signup appears to "log into the same user."
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      const result = await signInWithPopup(auth, provider);
      return { isNewUser: getAdditionalUserInfo(result)?.isNewUser === true };
    } catch (error) {
      if (!shouldFallBackToRedirect(error)) {
        throw error;
      }
      // Redirect returns via getRedirectResult; caller cannot observe isNewUser.
      await signInWithRedirect(auth, provider);
      return { isNewUser: false };
    }
  }, []);

  // Email/password always uses the Firebase JS SDK, including in the iOS shell,
  // so it works whether or not the installed build ships the native plugin.
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await createUserWithEmailAndPassword(auth, email, password);
  }, []);

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    await signOut(auth);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      configured,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      logout,
      getIdToken,
    }),
    [
      user,
      profile,
      loading,
      configured,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      logout,
      getIdToken,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      <PostHogIdentify user={user} profile={profile} loading={loading} />
      <PostAuthRedirectHandler />
      <AccountSessionSync user={user} profile={profile} />
      <NativePushRegistrar />
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const db = getFirebaseDb();
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? (snapshot.data() as UserProfile) : null;
}
