import { describe, expect, it } from "vitest";
import { isSentMessage, TICKET_ORIGIN } from "./ticket";

describe("Formulaire de signalement", () => {
  it("on ne croit que le message « envoyé » de Tool Proj", () => {
    const ok = { source: "toolproj-ticket", type: "sent", id: 12 };
    expect(isSentMessage(TICKET_ORIGIN, ok)).toBe(true);
    expect(isSentMessage("https://autre-site.example", ok)).toBe(false);
    expect(isSentMessage(TICKET_ORIGIN, { source: "toolproj-ticket", type: "ready" })).toBe(false);
    expect(isSentMessage(TICKET_ORIGIN, { source: "autre", type: "sent" })).toBe(false);
    expect(isSentMessage(TICKET_ORIGIN, null)).toBe(false);
    expect(isSentMessage(TICKET_ORIGIN, "sent")).toBe(false);
  });
});
