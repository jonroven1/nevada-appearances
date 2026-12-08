import { describe, expect, it } from "vitest";
import { __gaConversionEventsForTest } from "./analytics";

describe("GA4 conversion event mapping", () => {
  it("maps sign_up to sign_up + generate_lead", () => {
    const events = __gaConversionEventsForTest("sign_up", {
      method: "email",
      role: "firm",
    });
    expect(events.map((e) => e.event)).toEqual(["sign_up", "generate_lead"]);
    expect(events[1].params.lead_source).toBe("signup_email");
  });

  it("maps onboarding_complete to generate_lead", () => {
    const events = __gaConversionEventsForTest("onboarding_complete", {
      role: "attorney",
    });
    expect(events).toHaveLength(1);
    expect(events[0].event).toBe("generate_lead");
    expect(events[0].params.lead_source).toBe("attorney_onboarding");
  });

  it("maps request_created to generate_lead with value", () => {
    const events = __gaConversionEventsForTest("request_created", {
      request_id: "abc",
      total_cents: 2599,
      county: "Clark",
    });
    expect(events[0].event).toBe("generate_lead");
    expect(events[0].params.value).toBe(25.99);
    expect(events[0].params.currency).toBe("USD");
  });

  it("maps request_accepted to purchase", () => {
    const events = __gaConversionEventsForTest("request_accepted", {
      request_id: "req_1",
      total_cents: 15000,
      payment_status: "matched",
    });
    expect(events[0].event).toBe("purchase");
    expect(events[0].params.transaction_id).toBe("req_1");
    expect(events[0].params.value).toBe(150);
    expect(events[0].params.currency).toBe("USD");
  });

  it("maps payment_method_saved to add_payment_info", () => {
    const events = __gaConversionEventsForTest("payment_method_saved", {
      source: "request_form",
    });
    expect(events[0].event).toBe("add_payment_info");
    expect(events[0].params.payment_type).toBe("card");
  });

  it("maps card_payment to purchase with payment intent id", () => {
    const events = __gaConversionEventsForTest("card_payment", {
      request_id: "req_2",
      payment_intent_id: "pi_123",
      amount_cents: 1999,
    });
    expect(events[0].event).toBe("purchase");
    expect(events[0].params.transaction_id).toBe("pi_123");
    expect(events[0].params.value).toBe(19.99);
  });
});
