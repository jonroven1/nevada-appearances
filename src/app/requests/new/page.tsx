"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { addDoc, collection, serverTimestamp, Timestamp } from "firebase/firestore";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RequireAuth, RequireOnboarding } from "@/components/auth/RequireAuth";
import { FileAttachmentPicker, type PendingFile } from "@/components/requests/FileAttachmentPicker";
import { HearingTypeCombobox } from "@/components/requests/HearingTypeCombobox";
import { PricingTierSelector } from "@/components/requests/PricingTierSelector";
import {
  getVenueMode,
  MAX_ADDRESS_LENGTH,
  MAX_COURT_NAME_LENGTH,
  OTHER_VENUE_LABEL,
  OTHER_VENUE_VALUE,
  resolveVenue,
  venueGroupsFor,
} from "@/lib/venues";
import {
  PaymentMethodSetup,
  type PaymentMethodSetupHandle,
} from "@/components/stripe/PaymentMethodSetup";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/contexts/AuthContext";
import { captureAnalyticsEvent } from "@/lib/analytics";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  APPEARANCE_TYPES,
  DEFAULT_COUNTY,
  NV_COUNTIES,
  CASE_TYPES,
  DEFAULT_DEPOSITION_HOURS,
  DEFAULT_HEARING_TYPE_BY_APPEARANCE,
  DEPOSITION_TIER_RATE_RANGE,
  getHearingTypesForAppearance,
  MAX_DEPOSITION_HOURS,
  MIN_DEPOSITION_HOURS,
  PLATFORM_FEE_CENTS,
  WORKERS_COMP_HEARING_TYPES,
} from "@/lib/constants";
import { CARD_PROCESSING_DISCLOSURE } from "@/lib/card-processing";
import { nevadaCourtHolidayOn } from "@/lib/court-holidays";
import {
  calculateFees,
  calculatePricingTiers,
  MAX_APPEARANCE_FEE_CENTS,
  MIN_APPEARANCE_FEE_CENTS,
  tierFromBudget,
} from "@/lib/pricing";
import { uploadRequestAttachments } from "@/lib/uploads";
import {
  formatCurrency,
  formatDate,
  getProfileFullName,
  parsePacificDateTimeLocal,
} from "@/lib/utils";
import type { AppearanceType } from "@/lib/types";

function dollarsFromCents(cents: number): string {
  return (cents / 100).toFixed(0);
}

function parseBudgetDollars(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const dollars = Number(trimmed);
  if (!Number.isFinite(dollars)) return null;
  return Math.round(dollars * 100);
}

function NewRequestForm() {
  const { profile, getIdToken } = useAuth();
  const router = useRouter();
  const uploadBatchId = useId().replace(/:/g, "");
  const paymentSetupRef = useRef<PaymentMethodSetupHandle>(null);
  const [cardSavedInline, setCardSavedInline] = useState(false);

  const [county, setCounty] = useState<string>(DEFAULT_COUNTY);
  const [venueSelection, setVenueSelection] = useState("");
  const [court, setCourt] = useState("");
  const [address, setAddress] = useState("");
  const [department, setDepartment] = useState("");
  const [hearingDate, setHearingDate] = useState("");
  const [appearanceType, setAppearanceType] = useState<AppearanceType>(APPEARANCE_TYPES[0].value);
  const [hearingType, setHearingType] = useState<string>(
    DEFAULT_HEARING_TYPE_BY_APPEARANCE[APPEARANCE_TYPES[0].value]
  );
  const [depositionHours, setDepositionHours] = useState(DEFAULT_DEPOSITION_HOURS);
  const [caseType, setCaseType] = useState<string>("Civil Case");
  const [caseNumber, setCaseNumber] = useState("");
  const [caseName, setCaseName] = useState("");
  const [isRemote, setIsRemote] = useState(false);
  const [budgetDollars, setBudgetDollars] = useState("");
  const [budgetTouched, setBudgetTouched] = useState(false);
  const [notes, setNotes] = useState("");
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isDeposition = appearanceType === "deposition";
  const venueMode = getVenueMode(caseType, hearingType);
  const stateHoliday =
    !isDeposition &&
    (venueMode === "state" || venueMode === "workers_comp") &&
    hearingDate
      ? nevadaCourtHolidayOn(hearingDate.slice(0, 10))
      : undefined;
  const venueGroups = useMemo(() => venueGroupsFor(venueMode, county), [venueMode, county]);
  const resolvedVenue = isDeposition
    ? { court: court.trim(), address: address.trim(), isOther: true, venue: undefined }
    : resolveVenue(venueGroups, venueSelection, { court, address });
  const isOtherVenue = !isDeposition && resolvedVenue.isOther;
  const hasVenueOptions = venueGroups.some((g) => g.options.length > 0);

  const pricingTiers = useMemo(() => {
    const hearing = hearingDate ? parsePacificDateTimeLocal(hearingDate) : null;
    if (!hearing) {
      return calculatePricingTiers({
        appearanceType,
        hearingType,
        county,
        hearingDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        isRemote,
        depositionHours: isDeposition ? depositionHours : undefined,
      });
    }

    return calculatePricingTiers({
      appearanceType,
      hearingType,
      county,
      hearingDate: hearing,
      isRemote,
      depositionHours: isDeposition ? depositionHours : undefined,
    });
  }, [appearanceType, hearingType, county, hearingDate, isRemote, depositionHours, isDeposition]);

  useEffect(() => {
    if (!budgetTouched) {
      setBudgetDollars(dollarsFromCents(pricingTiers.recommendedCents));
    }
  }, [pricingTiers.recommendedCents, budgetTouched]);

  // Align case type when a workers' comp hearing is chosen.
  useEffect(() => {
    if (
      WORKERS_COMP_HEARING_TYPES.includes(hearingType) &&
      caseType !== "Workers' Compensation"
    ) {
      setCaseType("Workers' Compensation");
    }
  }, [hearingType, caseType]);

  const budgetCents = parseBudgetDollars(budgetDollars) ?? 0;
  const pricingTier = tierFromBudget(pricingTiers, budgetCents);
  const { platformFeeCents, cardProcessingFeeCents, totalCents } =
    calculateFees(budgetCents);
  const handleAppearanceTypeChange = (value: AppearanceType) => {
    setAppearanceType(value);
    const allowed = new Set<string>(getHearingTypesForAppearance(value));
    const nextDefault = DEFAULT_HEARING_TYPE_BY_APPEARANCE[value];
    if (value === "deposition" || !allowed.has(hearingType)) {
      setHearingType(nextDefault);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || profile.role !== "firm") return;

    const hearing = parsePacificDateTimeLocal(hearingDate);
    if (!hearing) {
      setError("Please select a hearing date and time.");
      return;
    }

    if (!resolvedVenue.court) {
      setError(
        isDeposition
          ? "Please enter the deposition location."
          : isOtherVenue
            ? "Please enter the court name."
            : `Please select a courthouse, or choose "${OTHER_VENUE_LABEL}".`
      );
      return;
    }

    if (isOtherVenue && !resolvedVenue.address) {
      setError("Please enter the court's address.");
      return;
    }

    if (!caseNumber.trim()) {
      setError("Please enter the case number.");
      return;
    }

    if (!caseName.trim()) {
      setError("Please enter the case name.");
      return;
    }

    if (isDeposition && depositionHours < MIN_DEPOSITION_HOURS) {
      setError("Please enter the number of deposition hours.");
      return;
    }

    if (
      !Number.isFinite(budgetCents) ||
      budgetCents < MIN_APPEARANCE_FEE_CENTS ||
      budgetCents > MAX_APPEARANCE_FEE_CENTS
    ) {
      setError(
        `Enter an appearance fee between ${formatCurrency(MIN_APPEARANCE_FEE_CENTS)} and ${formatCurrency(MAX_APPEARANCE_FEE_CENTS)}.`
      );
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Optional: save card while posting (not required — charged on accept).
      if (
        !profile.hasPaymentMethod &&
        !cardSavedInline &&
        paymentSetupRef.current?.ready
      ) {
        try {
          await paymentSetupRef.current.confirm();
          setCardSavedInline(true);
        } catch {
          // Allow post without card; firm pays when an attorney accepts.
        }
      }

      const attachments = await uploadRequestAttachments(
        profile.uid,
        uploadBatchId,
        pendingFiles
      );

      const db = getFirebaseDb();
      const expiresAt = new Date(hearing.getTime() - 2 * 60 * 60 * 1000);

      // Omit empty optional strings — Firestore rules reject null for optional string fields.
      const docRef = await addDoc(collection(db, "appearance_requests"), {
        firmId: profile.uid,
        firmName: profile.firmName ?? getProfileFullName(profile),
        status: "open",
        county,
        court: resolvedVenue.court,
        ...(resolvedVenue.address ? { address: resolvedVenue.address } : {}),
        ...(department.trim() ? { department: department.trim() } : {}),
        hearingDate: Timestamp.fromDate(hearing),
        hearingType,
        appearanceType,
        caseType,
        ...(isDeposition ? { depositionHours } : {}),
        caseNumber: caseNumber.trim(),
        caseName: caseName.trim(),
        isRemote,
        pricingTier,
        minimumBudgetCents: pricingTiers.minimumCents,
        recommendedBudgetCents: pricingTiers.recommendedCents,
        betterOfferBudgetCents: pricingTiers.betterOfferCents,
        attachments,
        autoBoostEnabled: false,
        boostCount: 0,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        budgetCents,
        platformFeeCents,
        cardProcessingFeeCents,
        totalCents,
        expiresAt: Timestamp.fromDate(expiresAt),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      captureAnalyticsEvent("request_created", {
        request_id: docRef.id,
        county,
        appearance_type: appearanceType,
        is_remote: isRemote,
        pricing_tier: pricingTier,
        total_cents: totalCents,
        value: totalCents / 100,
        // Matches server notify insert id so PostHog can dedupe.
        $insert_id: `request_created:${docRef.id}`,
      });

      // Fire-and-forget ops notice + county-matched attorney alerts.
      try {
        const token = await getIdToken();
        if (token) {
          void fetch("/api/ops/event", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              type: "appearance_created",
              subject: `Appearance created: ${county} — ${hearingType}`,
              details: {
                requestId: docRef.id,
                firmName: profile.firmName ?? getProfileFullName(profile),
                county,
                court: resolvedVenue.court,
                ...(isOtherVenue
                  ? { courtNotListed: true, address: resolvedVenue.address }
                  : {}),
                hearingType,
                appearanceType,
                isRemote,
                hearingDate: formatDate(hearing),
                budget: formatCurrency(budgetCents),
                total: formatCurrency(totalCents),
                caseNumber: caseNumber.trim(),
                caseName: caseName.trim(),
              },
            }),
          });
          void fetch(`/api/requests/${docRef.id}/notify`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
        }
      } catch {
        // Non-blocking.
      }

      router.push(`/requests/${docRef.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create request.");
    } finally {
      setLoading(false);
    }
  };

  if (profile?.role !== "firm") {
    return (
      <Card>
        <p className="text-navy-600">Only hiring firms can submit appearance requests.</p>
      </Card>
    );
  }

  return (
    <Card>
      <h1 className="text-2xl font-bold text-navy-900">
        {isDeposition ? "New deposition request" : "New appearance request"}
      </h1>
      <p className="mt-2 text-sm text-navy-600">
        Free to post. Matching attorneys in the selected county are emailed when
        alerts are configured. Your card is saved so we can match instantly —
        you&apos;re only charged if an attorney accepts.
      </p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="appearanceType">Appearance type</Label>
            <Select
              id="appearanceType"
              value={appearanceType}
              onChange={(e) => handleAppearanceTypeChange(e.target.value as AppearanceType)}
            >
              {APPEARANCE_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </Select>
          </div>
          {!isDeposition && (
            <div>
              <Label htmlFor="hearingType">Hearing type</Label>
              <HearingTypeCombobox
                id="hearingType"
                appearanceType={appearanceType}
                value={hearingType}
                onChange={setHearingType}
              />
              <p className="mt-1 text-xs text-navy-500">
                Type to search or pick from the dropdown.
              </p>
            </div>
          )}
        </div>

        {isDeposition && (
          <div>
            <Label htmlFor="depositionHours">Number of hours</Label>
            <Input
              id="depositionHours"
              type="number"
              min={MIN_DEPOSITION_HOURS}
              max={MAX_DEPOSITION_HOURS}
              step={1}
              value={depositionHours}
              onChange={(e) => setDepositionHours(Number(e.target.value))}
              required
            />
            <p className="mt-1 text-xs text-navy-500">
              Typical rates: {DEPOSITION_TIER_RATE_RANGE.minimum} (new),{" "}
              {DEPOSITION_TIER_RATE_RANGE.recommended} (mid-level),{" "}
              {DEPOSITION_TIER_RATE_RANGE.better_offer} (experienced).
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="county">County</Label>
            <Select
              id="county"
              value={county}
              onChange={(e) => setCounty(e.target.value)}
            >
              {NV_COUNTIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="caseType">Case type</Label>
            <Select
              id="caseType"
              value={caseType}
              onChange={(e) => setCaseType(e.target.value)}
            >
              {CASE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <Label htmlFor="court">
            {isDeposition
              ? "Location"
              : venueMode === "workers_comp"
                ? "Hearings Division office"
                : venueMode === "bankruptcy"
                  ? "Bankruptcy court"
                  : venueMode === "federal"
                    ? "Federal courthouse"
                    : "Courthouse"}
          </Label>
          {isDeposition ? (
            <Input
              id="court"
              value={court}
              onChange={(e) => setCourt(e.target.value)}
              placeholder="Reporting facility or office"
              maxLength={MAX_COURT_NAME_LENGTH}
              required
            />
          ) : (
            <>
              <Select
                id="court"
                value={resolvedVenue.venue || isOtherVenue ? venueSelection : ""}
                onChange={(e) => setVenueSelection(e.target.value)}
                required
              >
                <option value="" disabled>
                  {!hasVenueOptions
                    ? `No listed venues for this county — choose ${OTHER_VENUE_LABEL}`
                    : venueMode === "workers_comp"
                      ? "Select a Hearings Division office"
                      : venueMode === "bankruptcy"
                        ? "Select a bankruptcy court"
                        : venueMode === "federal"
                          ? "Select a federal courthouse"
                          : "Select a courthouse"}
                </option>
                {venueGroups
                  .filter((group) => group.options.length > 0)
                  .map((group) => (
                    <optgroup key={group.label} label={group.label}>
                      {group.options.map((venue) => (
                        <option key={venue.name} value={venue.name}>
                          {venue.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                <option value={OTHER_VENUE_VALUE}>{OTHER_VENUE_LABEL}</option>
              </Select>
              {resolvedVenue.venue?.note && (
                <p className="mt-1 text-xs text-amber-700">{resolvedVenue.venue.note}</p>
              )}
              {!isOtherVenue && (
                <p className="mt-1 text-xs text-navy-500">
                  Court not in the list? Choose &ldquo;{OTHER_VENUE_LABEL}&rdquo; to type it in.
                </p>
              )}
            </>
          )}
        </div>

        {isOtherVenue && (
          <div>
            <Label htmlFor="customCourt">Court name</Label>
            <Input
              id="customCourt"
              value={court}
              onChange={(e) => setCourt(e.target.value)}
              placeholder="e.g. Moapa Valley Justice Court"
              maxLength={MAX_COURT_NAME_LENGTH}
              required
            />
            <p className="mt-1 text-xs text-navy-500">
              Attorneys are alerted by the county selected above — make sure it&apos;s
              the county where this court is located.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="address">Address</Label>
            {isDeposition || isOtherVenue ? (
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="123 Main St, Las Vegas, NV 89101"
                maxLength={MAX_ADDRESS_LENGTH}
                required={isOtherVenue}
              />
            ) : (
              <Input
                id="address"
                value={resolvedVenue.address}
                readOnly
                className="bg-navy-50 text-navy-700"
                placeholder="Fills from the selected venue"
              />
            )}
            <p className="mt-1 text-xs text-navy-500">
              {isDeposition || isOtherVenue
                ? "Include the full address and any suite or room details."
                : "Filled automatically from the venue list."}
            </p>
          </div>
          <div>
            <Label htmlFor="department">
              {isDeposition ? "Suite / room" : "Department"}
            </Label>
            <Input
              id="department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder={isDeposition ? "Suite 200" : "Dept. 14"}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="hearingDate">
              {isDeposition ? "Deposition date & time" : "Hearing date & time"}{" "}
              <span className="font-normal text-navy-500">(Pacific Time)</span>
            </Label>
            <Input
              id="hearingDate"
              type="datetime-local"
              value={hearingDate}
              onChange={(e) => setHearingDate(e.target.value)}
              required
            />
            {stateHoliday && (
              <p className="mt-1 text-xs text-amber-700">
                {stateHoliday.name} is a Nevada court holiday (NRS 236.015) — state
                courts and the Hearings Division are closed. Double-check the date.
              </p>
            )}
          </div>
          <div>
            <Label>Remote appearance?</Label>
            <div className="mt-2 flex gap-4">
              <label className="flex items-center gap-2 text-sm text-navy-800">
                <input
                  type="radio"
                  name="isRemote"
                  checked={!isRemote}
                  onChange={() => setIsRemote(false)}
                />
                In person
              </label>
              <label className="flex items-center gap-2 text-sm text-navy-800">
                <input
                  type="radio"
                  name="isRemote"
                  checked={isRemote}
                  onChange={() => setIsRemote(true)}
                />
                Remote
              </label>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="caseNumber">Case number</Label>
            <Input
              id="caseNumber"
              value={caseNumber}
              onChange={(e) => setCaseNumber(e.target.value)}
              required
              placeholder="e.g. 26-CV-123456"
            />
          </div>
          <div>
            <Label htmlFor="caseName">Case name</Label>
            <Input
              id="caseName"
              value={caseName}
              onChange={(e) => setCaseName(e.target.value)}
              required
              placeholder="e.g. Smith v. Jones"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="budgetDollars">Your appearance fee</Label>
          <div className="relative mt-2 max-w-xs">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-navy-500">
              $
            </span>
            <Input
              id="budgetDollars"
              type="number"
              min={MIN_APPEARANCE_FEE_CENTS / 100}
              max={MAX_APPEARANCE_FEE_CENTS / 100}
              step={1}
              inputMode="decimal"
              className="pl-7"
              value={budgetDollars}
              onChange={(e) => {
                setBudgetTouched(true);
                setBudgetDollars(e.target.value);
              }}
              required
            />
          </div>
          <p className="mt-1 text-xs text-navy-500">
            Enter the fee you want to offer attorneys. Guidance below is for
            reference only.
          </p>
          <div className="mt-4">
            <PricingTierSelector
              tiers={pricingTiers}
              activeTier={pricingTier}
              hearingDate={hearingDate}
              depositionHours={isDeposition ? depositionHours : undefined}
            />
          </div>
          <div className="mt-3 space-y-1 text-sm text-navy-600">
            <p>
              Appearance fee: {formatCurrency(budgetCents)}
              {" · "}
              Matched booking fee: {formatCurrency(PLATFORM_FEE_CENTS)}
              {" · "}
              Card processing: {formatCurrency(cardProcessingFeeCents)}
            </p>
            <p>
              Total if matched:{" "}
              <span className="font-semibold text-navy-900">
                {formatCurrency(totalCents)}
              </span>
            </p>
            <p className="text-xs text-navy-500">{CARD_PROCESSING_DISCLOSURE}</p>
          </div>
        </div>

        <div>
          <Label htmlFor="notes">Instructions (optional)</Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={4}
            placeholder={
              isDeposition
                ? "Witness name, key topics, exhibits, and what the covering attorney needs to know..."
                : "Key issues, client info, what the appearance attorney needs to know..."
            }
          />
        </div>

        <FileAttachmentPicker
          files={pendingFiles}
          onChange={setPendingFiles}
          disabled={loading}
        />

        {!profile.hasPaymentMethod && !cardSavedInline && (
          <div className="space-y-3 rounded-lg border border-navy-200 bg-navy-50/60 p-4">
            <div>
              <h2 className="text-sm font-semibold text-navy-900">
                Optional: save a card now
              </h2>
              <p className="mt-1 text-sm text-navy-600">
                Free to post without a card. When an attorney accepts, you&apos;ll
                add a card to complete the match — or save one now so matching is
                instant. Charged only when an attorney accepts.
              </p>
              <div className="mt-3 space-y-1 rounded-md bg-white/80 px-3 py-2 text-sm text-navy-700">
                <p>
                  Appearance fee: {formatCurrency(budgetCents)}
                  {" · "}
                  Matched booking fee: {formatCurrency(PLATFORM_FEE_CENTS)}
                  {" · "}
                  Card processing: {formatCurrency(cardProcessingFeeCents)}
                </p>
                <p>
                  Total if matched:{" "}
                  <span className="font-semibold text-navy-900">
                    {formatCurrency(totalCents)}
                  </span>
                </p>
                <p className="text-xs text-navy-500">
                  {CARD_PROCESSING_DISCLOSURE}
                </p>
              </div>
            </div>
            <PaymentMethodSetup
              ref={paymentSetupRef}
              embedded
              autoLoad
              billingZip={profile.zip}
              returnPath="/requests/new"
              onComplete={() => setCardSavedInline(true)}
            />
          </div>
        )}

        {cardSavedInline && (
          <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
            Card saved. You&apos;re only charged if an attorney accepts.
          </p>
        )}

        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" disabled={loading}>
          {loading ? "Submitting..." : "Broadcast to attorneys"}
        </Button>
      </form>
    </Card>
  );
}

export default function NewRequestPage() {
  return (
    <RequireAuth>
      <RequireOnboarding>
        <Header />
        <main className="mx-auto max-w-2xl px-4 py-10">
          <NewRequestForm />
        </main>
        <Footer />
      </RequireOnboarding>
    </RequireAuth>
  );
}
