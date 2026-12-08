import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { APP_NAME, CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: `Privacy Policy | ${APP_NAME}`,
  description:
    "Privacy Policy for Nevada Appearances — how we collect, use, and share information on the appearance attorney marketplace and iOS app.",
  path: "/privacy",
});

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="underline" target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

function ContactLink() {
  return (
    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-navy-900">Privacy Policy</h1>
        <p className="mt-2 text-sm text-navy-500">
          Effective date: December 8, 2026 · Last updated: December 8, 2026
        </p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-navy-800">
          <p>
            This Privacy Policy describes how {APP_NAME}, operated by{" "}
            {OPERATOR_NAME} (“we,” “us”), collects, uses, and shares information when you use
            our website at nevadaappearances.com, our iOS app, and related
            services (together, the “Platform”). {APP_NAME} is a
            marketplace where law firms post court appearances and depositions
            and Nevada-licensed attorneys accept them. Our iOS app shows the same
            Platform as the website, so this Policy applies to both.
          </p>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              1. Information we collect
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Account data:</strong> name, email, phone, address, firm
                name, State Bar of Nevada number, website, practice areas,
                counties of coverage, and profile bio.
              </li>
              <li>
                <strong>Sign-in data:</strong> we use Firebase Authentication
                (Google). You can sign in with email and password, with Google,
                or, in the iOS app, with Sign in with Apple. Firebase stores your
                password securely; we never see it. With Google or Apple, we
                receive your name, email, and an account identifier from that
                provider. If you choose Apple’s “Hide My Email,”
                we receive a private relay address, and Apple forwards our emails
                to you.
              </li>
              <li>
                <strong>Attorney license verification:</strong> when an attorney
                signs up, a member of our team looks up the bar number in the
                State Bar of Nevada’s public member directory. We keep the
                license status we confirmed, a PDF copy of that public record
                (which can show the attorney’s listed contact details, admission
                date, and any public discipline), and a log of who reviewed it.
              </li>
              <li>
                <strong>Appearance requests and reports:</strong> court, county,
                department, hearing details, case names and numbers, notes,
                uploaded documents, appearance reports, and reviews. Firms should
                include only the client information an attorney needs to cover
                the appearance.
              </li>
              <li>
                <strong>Payment data:</strong> processed by Stripe. Firms enter
                card details directly into Stripe. Attorneys set up payouts with
                Stripe Connect, where Stripe collects bank account details,
                identity details, and the SSN or EIN needed for 1099 tax
                reporting. Stripe holds that information, not us. We store only
                Stripe customer and account identifiers, payout status, and the
                amounts of charges and payouts.
              </li>
              <li>
                <strong>Communications:</strong> emails and messages you send us,
                contact form and feedback survey submissions, text-message
                replies (such as STOP or HELP), and the transactional emails and
                texts we send you.
              </li>
              <li>
                <strong>Device and usage data:</strong> device and browser
                information, IP address, approximate location derived from your
                IP address, pages viewed, actions taken, errors, and session
                recordings. See section 4.
              </li>
              <li>
                <strong>Push notification tokens:</strong> if you allow
                notifications in the iOS app, we store a device token so we can
                send you alerts. See section 5.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              2. How we use information
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Operate the marketplace: posting requests, matching attorneys,
                charging firms, and paying attorneys.
              </li>
              <li>
                Verify that attorneys are licensed and in good standing with the
                State Bar of Nevada.
              </li>
              <li>
                Send job alerts (by email, text, or push notification) to
                attorneys, and send account and transaction notices to all users.
              </li>
              <li>Prevent fraud and spam, enforce our Terms, and secure the Platform.</li>
              <li>
                Understand how the Platform is used, fix errors, and improve
                features, including tracking which referral links and campaigns
                bring in new users.
              </li>
              <li>Comply with law, including tax reporting, and respond to lawful requests.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              3. How we share information
            </h2>
            <p>We may share information with:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>Other users</strong> as needed for an appearance. For
                example, attorneys see a request’s firm name and details,
                and the firm sees the attorney’s name and profile after
                acceptance. Reviews appear on profiles.
              </li>
              <li>
                <strong>Service providers</strong> that run parts of the Platform
                for us:
                <ul className="mt-1 list-[circle] space-y-1 pl-5">
                  <li>
                    Google Firebase and Google Cloud (sign-in, database, file
                    storage, hosting, and push notification delivery through
                    Firebase Cloud Messaging and Apple’s push service).
                  </li>
                  <li>
                    Stripe (payments and payouts; see the{" "}
                    <ExternalLink href="https://stripe.com/privacy">
                      Stripe Privacy Policy
                    </ExternalLink>
                    ).
                  </li>
                  <li>PostHog (product analytics, error tracking, and session replay).</li>
                  <li>Google Analytics (website and app usage statistics).</li>
                  <li>Resend (sending email).</li>
                  <li>Twilio (sending and receiving text messages).</li>
                  <li>
                    Google reCAPTCHA (spam protection on the contact and feedback
                    forms; subject to the{" "}
                    <ExternalLink href="https://policies.google.com/privacy">
                      Google Privacy Policy
                    </ExternalLink>
                    ).
                  </li>
                  <li>Google and Apple, when you choose to sign in with them.</li>
                </ul>
                These providers may use the information only to provide their
                services to us.
              </li>
              <li>
                <strong>The State Bar of Nevada</strong>, whose public directory
                we search by bar number when we review an attorney’s license.
              </li>
              <li>
                <strong>Legal / safety</strong> recipients when required by law
                or to protect rights and safety.
              </li>
              <li>
                <strong>Business transfers</strong> in connection with a merger,
                acquisition, or asset sale.
              </li>
            </ul>
            <p>
              We do not sell personal information, and we do not share it for
              cross-context behavioral advertising. We do not show ads on the
              Platform.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              4. Analytics, session replay &amp; cookies
            </h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <strong>PostHog.</strong> We record pages viewed and actions
                taken, linked to your account (user ID, email, and account type)
                once you sign in. We also record errors, browser console messages,
                and page-load timing so we can fix problems. PostHog uses your IP
                address to estimate your city and country.
              </li>
              <li>
                <strong>Session replay.</strong> PostHog records how you use
                pages, including clicks, scrolling, mouse movement, and the page
                content shown on screen, so we can see where the Platform is
                confusing or broken. What you type into form fields, including
                passwords and card fields, is masked and not recorded. Other text
                displayed on a page, such as request details, can appear in a
                recording. Recordings are deleted after 30 days.
              </li>
              <li>
                <strong>Google Analytics.</strong> We collect page views and
                device and browser information, with IP addresses anonymized. We
                have not linked Google Analytics to Google advertising products,
                and in the iOS app its advertising features are turned off.
                Google Analytics keeps user-level data for 14 months.
              </li>
              <li>
                <strong>Cookies and local storage.</strong> We and these
                providers use cookies and similar browser storage to keep you
                signed in, remember referral links for 90 days, and measure
                usage. You can control cookies through your browser settings;
                some features may not work if cookies are disabled.
              </li>
            </ul>
            <p>
              The iOS app does not use the device’s advertising identifier
              and does not track you across other companies’ apps or
              websites. Our analytics providers (PostHog and Google Analytics)
              collect information about your activity on the Platform for us;
              we do not allow third parties to collect information about your
              online activities over time and across other websites or online
              services for advertising.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              5. Push notifications (iOS app)
            </h2>
            <p>
              Attorneys who allow notifications in the iOS app receive alerts
              about new jobs in their counties. We store the device’s push
              token with your account and send alerts through Firebase Cloud
              Messaging and Apple’s push notification service. When you sign
              out or delete your account, the app invalidates the token. To turn
              notifications off at any time, go to your iPhone’s Settings
              &gt; Notifications &gt; {APP_NAME}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              6. SMS / Text Messaging
            </h2>
            <p>
              No mobile information will be shared with third parties/affiliates
              for marketing/promotional purposes. All the above categories exclude
              text messaging originator opt-in data and consent; this information
              will not be shared with any third parties.
            </p>
            <p>
              Attorneys may opt in to transactional job-alert texts, which we send
              through Twilio. Details, sample messages, and opt-out instructions
              are on our{" "}
              <Link href="/sms" className="underline">
                SMS Terms
              </Link>{" "}
              page.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              7. Retention
            </h2>
            <p>
              We keep account and profile data while your account is open.
              Records of appearance requests, payments, payouts, and reviews are
              kept as long as needed to meet tax, accounting, and legal
              obligations and to resolve disputes, including after an account is
              deleted. Session recordings are deleted after 30 days, and Google
              Analytics deletes user-level data after 14 months. Stripe keeps
              payment and payout records under its own legal obligations.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              8. Deleting your account
            </h2>
            <p>
              You can delete your account yourself, on the website or in the iOS
              app, from{" "}
              <Link href="/profile" className="underline">
                Profile
              </Link>{" "}
              &gt; Delete account. You can also email <ContactLink />. If you have
              an open or matched appearance, you’ll need to cancel or
              complete it first.
            </p>
            <p>When you delete your account, we permanently delete:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>your login;</li>
              <li>your profile and public attorney or firm profile;</li>
              <li>documents you uploaded and your stored State Bar record;</li>
              <li>your app push notification tokens;</li>
              <li>
                your Stripe customer account and saved cards (firms), and your
                Stripe Connect payout account (attorneys). If you signed in with
                Apple, we also disconnect the app from your Apple ID.
              </li>
            </ul>
            <p>
              We keep the records described in section 7: past appearance
              requests, including the names on them; charges, payouts, and
              earnings records; reviews; referral credits; verification history;
              and messages you sent us. Stripe keeps its own records of past
              payments and payouts.
              We send a confirmation email after deletion.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              9. Your rights, including Nevada privacy rights
            </h2>
            <p>
              Wherever you live, you can ask us for a copy of your information,
              or ask us to correct or delete it, subject to the records we must
              keep under sections 7 and 8. You can review and correct most
              account and profile information yourself in{" "}
              <Link href="/profile" className="underline">
                Profile
              </Link>
              ; for anything else, email <ContactLink />.
            </p>
            <p>
              <strong>Nevada residents (NRS 603A.300–603A.360).</strong> The
              categories of covered information we collect are listed in
              section 1, and the categories of third parties we share it with
              are listed in section 3. We do not sell covered information.
              Nevada consumers may still submit a verified request directing us
              not to sell covered information we have collected or will collect
              about them: email <ContactLink /> with the subject “Nevada Do Not
              Sell Request” from the email address on your account. We respond
              within 60 days, extendable once by up to 30 days with notice to
              you.
            </p>
            <p>
              If you live in another state that gives you additional privacy
              rights, email <ContactLink /> and we will honor the rights that
              apply to you. We will not discriminate against you for exercising
              any privacy right.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              10. Children
            </h2>
            <p>
              The Platform is for attorneys and law firms. It is not directed to
              anyone under 18, and we do not knowingly collect personal
              information from children.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              11. Security
            </h2>
            <p>
              Information is encrypted in transit (HTTPS). Access is limited by
              account permissions, and payment details stay with Stripe. We use
              reasonable administrative and technical safeguards, but no method
              of transmission or storage is 100% secure.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              12. Changes &amp; contact
            </h2>
            <p>
              We may update this Policy by posting a new version with an updated
              date at the top of this page. For material changes, we will also
              notify account holders by email before the change takes effect.
              Questions or requests: <ContactLink />.
              See also our{" "}
              <Link href="/terms" className="underline">
                Terms of Service
              </Link>
              .
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
