import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { APP_NAME, CONTACT_EMAIL, OPERATOR_NAME } from "@/lib/constants";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata({
  title: `Terms of Service | ${APP_NAME}`,
  description:
    "Terms of Service for Nevada Appearances, the marketplace connecting hiring firms with Nevada appearance attorneys.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-3xl font-bold text-navy-900">Terms of Service</h1>
        <p className="mt-2 text-sm text-navy-500">Last updated: December 8, 2026</p>

        <div className="prose-legal mt-8 space-y-6 text-sm leading-relaxed text-navy-800">
          <p>
            These Terms of Service (&quot;Terms&quot;) govern your use of the
            website at nevadaappearances.com, our iOS app, and related services
            (the &quot;Platform&quot;), operated by {OPERATOR_NAME}{" "}
            (&quot;we,&quot; &quot;us,&quot; or &quot;Company&quot;). By creating
            an account or using the Platform, you agree to these Terms.
          </p>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">1. The Platform</h2>
            <p>
              {APP_NAME} is an online marketplace that helps law firms and
              attorneys with matters in Nevada post court appearance, hearing,
              and deposition coverage requests, and helps independent attorneys
              licensed by the State Bar of Nevada discover and accept those
              requests. We are not a law firm and do not provide legal
              advice. We are not a lawyer referral service: we do not recommend,
              rank, or vouch for attorneys, and we do not verify competence or
              conflict clearance. We do not form an attorney–client relationship
              with firms or with appearance counsel through the Platform. Hiring
              firms remain solely responsible for selecting counsel appropriate
              for each matter.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              2. Eligibility &amp; accounts
            </h2>
            <p>
              You must be at least 18 years old and able to form a binding
              contract. Appearance attorneys must be active members in good
              standing of the State Bar of Nevada (and admitted in any other
              court, such as the U.S. District Court for the District of
              Nevada, where the work they accept requires it) and are solely
              responsible for compliance with the Nevada Rules of Professional
              Conduct and all other professional rules, including conflicts,
              competence, local counsel requirements, and supervision. We review
              each attorney&apos;s State Bar of Nevada listing before approving
              the account, but that review is not a guarantee of good standing
              at the time of any appearance. Firms are responsible for ensuring
              that any appearance counsel they engage through the Platform is
              appropriate for the matter.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              3. Independent contractors
            </h2>
            <p>
              Appearance attorneys using the Platform are independent contractors,
              not employees, partners, or agents of the Company or of hiring
              firms unless they separately agree otherwise in writing. Attorneys
              control whether to accept any request. Firms control whether to
              post requests and which counsel to engage via acceptance on the
              Platform.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              4. Fees, payments, refunds &amp; cancellations
            </h2>
            {/* PENDING OWNER CONFIRMATION: fees, payout hold, and cancellation tiers below are copied unchanged from California Appearances (see SETUP.md). */}
            <p>
              This Section 4 is the Platform&apos;s Refund &amp; Cancellation
              Policy and is part of these Terms. {APP_NAME} is
              responsible for refund and cancellation decisions under this
              section. Payments are processed by Stripe, our payment processor.
              Stripe does not decide whether a refund is owed and does not set
              this policy. Attorneys are responsible for their own taxes; Stripe
              may collect tax information for 1099 reporting where required. All
              times in this section are Pacific Time (America/Los_Angeles),
              measured from the scheduled start time of the hearing or, for a
              deposition, the scheduled start time of the deposition. In this
              section, &quot;appearance&quot; includes court appearances and
              depositions, and &quot;hearing&quot; includes a deposition.
            </p>

            <div className="space-y-4 pl-5">
              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.1 How payment works
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    Posting an appearance request is free. Your card is not
                    charged when you post.
                  </li>
                  <li>
                    Your saved card is charged when an Appearance Attorney
                    accepts your request.
                  </li>
                  <li>
                    The amount charged has three parts:
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      <li>
                        <strong>Appearance fee:</strong> the amount paid to the
                        Appearance Attorney.
                      </li>
                      <li>
                        <strong>Matched booking fee:</strong> the {APP_NAME}{" "}
                        platform fee.
                      </li>
                      <li>
                        <strong>Card processing:</strong> a pass-through of the
                        card network processing cost charged on the appearance
                        fee and matched booking fee.
                      </li>
                    </ul>
                  </li>
                  <li>
                    We hold the payment and release the appearance fee (100% of
                    the posted fee) to the Appearance Attorney only after the
                    appearance is completed and the Appearance Attorney submits
                    the appearance report (via Stripe Connect). The one exception
                    is a late-cancellation payment under Section 4.3, which is
                    released when you cancel (or, if the Appearance Attorney has
                    not finished payout setup, once they do), with no report
                    required.
                  </li>
                  <li>
                    <strong>Review window:</strong> you have{" "}
                    <strong>48 hours</strong> to review the appearance and flag a
                    no-show or dispute on the request page. The 48 hours start at
                    the later of the scheduled hearing time or the time the
                    Appearance Attorney submits the appearance report. Until a
                    report is submitted, you can flag a no-show at any time after
                    the hearing starts.
                  </li>
                  <li>
                    <strong>Automatic release:</strong> if you do not flag a
                    no-show or dispute within the review window, the appearance
                    fee is released to the Appearance Attorney automatically 48
                    hours after the report is submitted. You may also approve
                    and release it sooner from the request page.
                  </li>
                  <li>
                    <strong>Flags freeze the payment:</strong> a no-show or
                    dispute flag stops the automatic release. A flag never
                    triggers an automatic refund or an automatic release — a
                    {APP_NAME} administrator reviews the booking and
                    decides under Section 4.6.
                  </li>
                  <li>
                    <strong>Missing reports:</strong> we remind the Appearance
                    Attorney by email 24 and 72 hours after the hearing time if
                    no appearance report has been submitted. If there is still
                    no report 72 hours after the hearing, the booking moves to
                    administrator review and the appearance fee stays held until
                    an administrator decides under Section 4.6.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.2 Cancelling before anyone accepts
                </h3>
                <p>
                  You can cancel an open request at any time before it is
                  accepted. Nothing has been charged, so there is nothing to
                  refund and no fee.
                </p>
              </div>

              <div className="space-y-2" id="section-4-3">
                <h3 className="font-semibold text-navy-900">
                  4.3 Cancelling after an Appearance Attorney accepts
                </h3>
                <p>
                  An Appearance Attorney who accepts your request reserves that
                  time and turns down other work. If you cancel a matched
                  appearance before it starts, what you get back depends on how
                  much notice you give. These tiers apply to{" "}
                  <strong>court appearances and depositions alike</strong>. For
                  an hourly deposition, the appearance fee is the amount actually
                  charged (the expected hours times the hourly rate).
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <strong>Within 2 hours after acceptance</strong>, if the
                    hearing is still more than 24 hours away:{" "}
                    <strong>full refund</strong> of everything charged (appearance
                    fee, matched booking fee, and card processing). The
                    Appearance Attorney receives nothing.
                  </li>
                  <li>
                    <strong>More than 48 hours before the hearing:</strong>{" "}
                    <strong>full refund</strong> of everything charged. The
                    Appearance Attorney receives nothing.
                  </li>
                  <li>
                    <strong>24 to 48 hours before the hearing:</strong> the
                    Appearance Attorney receives{" "}
                    <strong>25% of the appearance fee</strong> as a
                    late-cancellation payment. You are refunded the other 75% of
                    the appearance fee and the card processing on it. The matched
                    booking fee is not refunded.
                  </li>
                  <li>
                    <strong>Less than 24 hours before the hearing</strong> (but
                    before it starts): the Appearance Attorney receives{" "}
                    <strong>50% of the appearance fee</strong>. You are refunded
                    the other 50% of the appearance fee and the card processing on
                    it. The matched booking fee is not refunded.
                  </li>
                </ul>
                <p>
                  <strong>Card processing on late cancellations.</strong> Card
                  processing is charged on the appearance fee plus the matched
                  booking fee (Section 4.1). When you cancel late, we keep the
                  card processing on the amounts that are not refunded (the
                  matched booking fee and the attorney&apos;s late-cancellation
                  payment), calculated with the same formula as the original
                  charge (about 2.9% + $0.30), and refund the rest of the card
                  processing with the remaining appearance fee.
                </p>
                <p>
                  <strong>Example:</strong> a $150.00 appearance fee with a $19.99
                  matched booking fee and $5.23 card processing is a $175.22
                  charge. If you cancel 30 hours before the hearing, the
                  Appearance Attorney receives $37.50 (25%). You are refunded
                  $112.50 of the appearance fee plus $3.26 of card processing,
                  $115.76 in total. The $19.99 matched booking fee and $1.97 of
                  card processing are not refunded.
                </p>
                <p>
                  <strong>Which time counts.</strong> The time we receive your
                  cancellation is the time that counts, compared with the
                  scheduled start time in Pacific Time. Before you confirm a
                  cancellation in the app, we show you which tier applies, the
                  exact refund, and the attorney&apos;s payment. If the tier
                  changes before you confirm, we show you the new amounts
                  instead of cancelling.
                </p>
                <p>
                  <strong>After the hearing starts</strong> or the Appearance
                  Attorney has checked in or appeared, self-serve cancellation is
                  not available and the appearance generally counts as completed,
                  with no refund. Email{" "}
                  <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </a>{" "}
                  if you need help.
                </p>
                <p>
                  To cancel, use the cancel option on your request in your
                  dashboard, or email{" "}
                  <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </a>
                  . Court-ordered changes are handled under Section 4.4, and
                  cancellations or no-shows by the Appearance Attorney under
                  Section 4.5 (full refund to you). {APP_NAME} may,
                  at its discretion, issue a full refund instead of applying
                  these tiers.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.4 Hearings taken off calendar, continued, or vacated by the
                  court
                </h3>
                <p>
                  Courts move hearings often. Tell us and the Appearance Attorney
                  as soon as you learn of any change.
                </p>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <strong>
                      Notice more than 24 hours before the hearing:
                    </strong>{" "}
                    you get a full refund, or you can move the booking to the new
                    date if the same Appearance Attorney agrees to cover it.
                  </li>
                  <li>
                    <strong>
                      Notice less than 24 hours before the hearing:
                    </strong>{" "}
                    email{" "}
                    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                      {CONTACT_EMAIL}
                    </a>
                    . We will review the circumstances and may issue a full
                    refund, apply a credit toward a re-booked date within 60
                    days, or treat the booking as completed if the Appearance
                    Attorney already appeared or checked in.
                  </li>
                  <li>
                    <strong>
                      The court takes the matter off calendar or continues it
                      after the Appearance Attorney has checked in or appeared
                    </strong>{" "}
                    (for example, the case is called and continued, or the
                    attorney arrives to find it off calendar): the appearance
                    counts as completed. The attorney is paid in full and no
                    refund is issued.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.5 If the Appearance Attorney cancels or does not appear
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <strong>Attorney cancels:</strong> you receive a{" "}
                    <strong>full refund</strong> of the amounts charged for that
                    booking, unless we find a replacement attorney and you choose
                    to keep the booking. We will reopen your request and try to
                    rematch it right away, but we cannot guarantee a replacement,
                    especially on short notice.
                  </li>
                  <li>
                    <strong>Attorney does not appear (no-show):</strong> flag a
                    no-show on the request page (or email{" "}
                    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                      {CONTACT_EMAIL}
                    </a>
                    ) within the review window in Section 4.1 — 48 hours from
                    the later of the hearing time or the attorney&apos;s report
                    submission. The payment is frozen and reviewed under Section
                    4.6; the Appearance Attorney will have 2 business days to
                    respond. If an administrator confirms the no-show, or the
                    attorney does not respond, you receive a{" "}
                    <strong>full refund</strong>. Appearance Attorneys with
                    confirmed no-shows may be suspended or removed from the
                    Platform.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.6 Quality concerns and payment disputes
                </h3>
                <p>
                  If you believe the appearance was not handled as requested (for
                  example, the attorney appeared late, did not follow written
                  instructions, or did not submit an appearance report):
                </p>
                <ol className="list-decimal space-y-1 pl-5">
                  <li>
                    Flag a dispute on the request page{" "}
                    <strong>within the review window</strong> in Section 4.1 (48
                    hours from the later of the hearing time or the report
                    submission), or email{" "}
                    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                      {CONTACT_EMAIL}
                    </a>{" "}
                    within that window. Include what went wrong and any
                    supporting documents (minute order, tentative ruling,
                    emails). The flag freezes the payment: nothing is released
                    or refunded automatically.
                  </li>
                  <li>
                    We will share your concern with the Appearance Attorney, who
                    will have 3 business days to respond.
                  </li>
                  <li>
                    A {APP_NAME} administrator reviews both sides
                    and decides within 10 business days to either{" "}
                    <strong>release</strong> the appearance fee to the Appearance
                    Attorney, issue a <strong>full refund</strong> of your charge
                    (appearance fee, matched booking fee, and card processing),
                    or <strong>dismiss</strong> the flag, in which case the
                    payment follows the normal release schedule. We do not issue
                    partial refunds under this Section 4.6; partial refunds
                    happen only for late cancellations under Section 4.3.
                  </li>
                </ol>
                <p>
                  The same administrator review applies to bookings moved to
                  review because no appearance report was submitted within 72
                  hours of the hearing.
                </p>
                <p>
                  Our review covers payment on the Platform only. We do not
                  decide malpractice claims or questions of professional conduct;
                  those belong with the attorney&apos;s insurer or the State Bar
                  of Nevada. Disagreement with the court&apos;s ruling, by
                  itself, is not grounds for a refund.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.7 Matched booking fee and card processing
                </h3>
                <p>
                  When this section provides a full refund, it includes the
                  matched booking fee and card processing charged for that
                  booking. For a late cancellation under Section 4.3, the
                  matched booking fee and the card processing on the amounts not
                  refunded are kept, as described there. When an appearance is
                  completed (or treated as completed under this section), those
                  amounts are not refundable unless an administrator issues a
                  full refund under Section 4.6.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.8 How refunds are issued
                </h3>
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    {APP_NAME} issues approved refunds to the
                    original payment method used for the charge. Refunds are
                    processed through Stripe as our payment processor. We cannot
                    send a refund to a different card or account.
                  </li>
                  <li>
                    We initiate the refund within 2 business days of the
                    cancellation or decision. After initiation, card networks and
                    your bank typically post the credit within{" "}
                    <strong>5 to 10 business days</strong>. Timing after
                    initiation depends on your bank and card network, not on
                    {APP_NAME}.
                  </li>
                  <li>
                    You will get an email from {APP_NAME} when we
                    issue the refund.
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">4.9 Chargebacks</h3>
                <p>
                  Please contact us before disputing a charge with your bank;
                  most issues are resolved faster that way. If you file a
                  chargeback, we may pause posting or accepting new requests on
                  your account until the dispute is resolved. If a chargeback is
                  filed for an appearance that was completed under this section,
                  you remain responsible for the amount owed, and we will provide
                  the card network with records of the booking and the
                  appearance.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  4.10 Changes to refund terms
                </h3>
                <p>
                  We may update this Section 4 from time to time by posting
                  revised Terms. The version of this section in effect when an
                  appearance is accepted applies to that appearance.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              5. Case materials &amp; confidentiality
            </h2>
            <p>
              Firms may upload documents and case information for matched
              appearances. Attorneys must treat all such materials as
              confidential, use them only to perform the accepted appearance, and
              not disclose them except as required by law or with the firm&apos;s
              authorization. Do not upload materials you are not authorized to
              share.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              6. Malpractice insurance &amp; professional responsibility
            </h2>
            <p>
              Unless a hiring firm and attorney agree otherwise in writing, each
              attorney is responsible for maintaining appropriate professional
              liability coverage and for conflicts checks before accepting work.
              The Platform does not provide malpractice insurance.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              7. Prohibited conduct
            </h2>
            <p>
              You may not misuse the Platform or engage in conduct that harms
              other users, the Company, or the integrity of the marketplace.
              Without limiting the foregoing, you may not:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Circumvent payments, misrepresent your identity or Bar status,
                scrape or spam users, interfere with security, or use the
                Platform for unlawful purposes.
              </li>
              <li>
                Discriminate against, refuse to work with, or treat less
                favorably any user based on race, color, ancestry, national
                origin, religion, creed, age, sex, gender, gender identity,
                gender expression, sexual orientation, marital status, military
                or veteran status, disability, medical condition, genetic
                information, or any other characteristic protected by applicable
                federal, state, or local law.
              </li>
              <li>
                Harass, threaten, intimidate, bully, stalk, or abuse any user,
                or send unwanted sexual, demeaning, or otherwise offensive
                communications through the Platform or in connection with a
                booking arranged on the Platform.
              </li>
              <li>
                Retaliate against any user for reporting a concern, cooperating
                with a review, declining a request, cancelling under these
                Terms, or exercising rights under these Terms or applicable law.
              </li>
              <li>
                Post, upload, or transmit content that is defamatory, fraudulent,
                or that violates another person&apos;s privacy, publicity, or
                intellectual property rights.
              </li>
            </ul>
            <p>
              We may investigate reported violations, suspend or terminate
              accounts, and take other action we reasonably consider appropriate.
              This section does not create an employment relationship and does
              not limit obligations you may have under professional conduct rules
              or other applicable law.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              8. Disclaimers &amp; limitation of liability
            </h2>
            <p>
              THE PLATFORM IS PROVIDED &quot;AS IS.&quot; TO THE MAXIMUM EXTENT
              PERMITTED BY LAW, WE DISCLAIM WARRANTIES OF MERCHANTABILITY,
              FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. WE DO NOT
              WARRANT that matches will occur, that counsel will appear, or that
              Bar information displayed is complete. Our aggregate liability
              arising out of these Terms or the Platform will not exceed the
              greater of (a) fees you paid us in the three months before the
              claim or (b) $100.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">9. Indemnity</h2>
            <p>
              You agree to indemnify and hold harmless the Company from claims
              arising out of your use of the Platform, your appearances or hiring
              decisions, your content, or your violation of these Terms or
              applicable law.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              10. Termination
            </h2>
            <p>
              We may suspend or terminate access for violation of these Terms or
              for risk to users or the Platform. You may stop using the Platform
              at any time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              11. Dispute resolution; arbitration
            </h2>
            <p>
              Please read this section carefully. It requires you and the Company
              to resolve disputes through binding individual arbitration and
              limits the manner in which you may seek relief.
            </p>

            <div className="space-y-4 pl-5">
              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  11.1 Agreement to arbitrate
                </h3>
                <p>
                  Except for the carve-outs below, any dispute, claim, or
                  controversy arising out of or relating to these Terms, the
                  Platform, or the relationship between you and the Company (a
                  &quot;Dispute&quot;) will be resolved by binding arbitration
                  administered by the American Arbitration Association
                  (&quot;AAA&quot;) in accordance with its{" "}
                  <a
                    className="underline"
                    href="https://www.adr.org/rules-forms-and-fees/commercial/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Commercial Arbitration Rules
                  </a>
                  , as modified by this section. The rules then in effect when
                  the arbitration is commenced will apply. The Federal
                  Arbitration Act governs the interpretation and enforcement of
                  this arbitration agreement.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">11.2 Process</h3>
                <p>
                  Before commencing arbitration, the complaining party must send
                  a written notice of the Dispute describing the claim and
                  requested relief to{" "}
                  <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </a>
                  . If the Dispute is not resolved within 30 days, either party
                  may commence AAA arbitration. The arbitration will be conducted
                  by a single arbitrator. Unless you and the Company agree
                  otherwise, the seat of arbitration will be Clark County,
                  Nevada, and hearings may be held by video or telephone when
                  the AAA rules permit. The arbitrator may award any relief
                  available in court, except that the arbitrator may not award
                  relief on a class, collective, or representative basis.
                  Judgment on the award may be entered in any court of competent
                  jurisdiction.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  11.3 Class and collective action waiver
                </h3>
                <p>
                  You and the Company agree that each may bring Disputes against
                  the other only in an individual capacity, and not as a
                  plaintiff or class member in any purported class, collective,
                  consolidated, or representative proceeding. The arbitrator may
                  not consolidate more than one person&apos;s claims or preside
                  over any form of representative or class proceeding.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">11.4 Carve-outs</h3>
                <p>
                  Either party may bring an individual action in small claims
                  court if the claim qualifies. Either party may seek provisional
                  or injunctive relief in a court of competent jurisdiction to
                  protect intellectual property rights or to prevent unauthorized
                  access to or use of the Platform, without waiving the right to
                  arbitrate. Nothing in this section limits a party&apos;s right
                  to report matters to or cooperate with governmental
                  authorities.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">11.5 Opt-out</h3>
                <p>
                  You may opt out of this arbitration agreement by sending
                  written notice to{" "}
                  <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                    {CONTACT_EMAIL}
                  </a>{" "}
                  within 30 days of first accepting these Terms. Your notice must
                  include your name, the email associated with your account, and
                  a clear statement that you wish to opt out of arbitration.
                  Opting out does not affect any other provision of these Terms.
                </p>
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-navy-900">
                  11.6 Governing law &amp; venue for non-arbitrable claims
                </h3>
                <p>
                  These Terms are governed by the laws of the State of
                  Nevada, without regard to conflict-of-law principles,
                  except that the Federal Arbitration Act governs this
                  arbitration agreement. If this arbitration agreement is found
                  unenforceable as to a particular Dispute, that Dispute will be
                  resolved exclusively in the state or federal courts located in
                  Clark County, Nevada, and you and the Company consent
                  to personal jurisdiction there.
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              12. SMS Terms
            </h2>
            <p>
              Registered attorneys may optionally opt in to receive transactional
              text messages ({APP_NAME} Job Alerts) about new
              appearance requests in their counties, account approval, and booking
              updates. Consent is collected via an unchecked checkbox at signup or
              in account settings and is not a condition of using the Platform.
              Message frequency varies. Msg &amp; data rates may apply. Reply STOP
              to opt out or HELP for help. Full program details, sample messages,
              and privacy commitments are at{" "}
              <Link href="/sms" className="underline">
                /sms
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              13. Severability
            </h2>
            <p>
              If any provision of these Terms is held to be invalid, illegal, or
              unenforceable by a court or arbitrator of competent jurisdiction,
              that provision will be enforced to the maximum extent permissible,
              and the remaining provisions will continue in full force and
              effect. If a provision cannot be enforced as written, it will be
              modified only to the limited extent necessary to make it
              enforceable, without affecting the validity or enforceability of
              any other provision.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-navy-900">
              14. Changes &amp; contact
            </h2>
            <p>
              We may update these Terms by posting a revised version. Continued
              use after changes constitutes acceptance. Questions:{" "}
              <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>
              . See also our{" "}
              <Link href="/privacy" className="underline">
                Privacy Policy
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
