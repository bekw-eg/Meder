import { describe, expect, it } from "vitest";
import { nfcUrl, parseScanVia } from "@/lib/nfc";

describe("NFC-метка", () => {
  it("на метку пишется ссылка карточки с пометкой источника", () => {
    expect(nfcUrl("https://meder.kz/c/demo-arman-7Kq2xP9m")).toBe("https://meder.kz/c/demo-arman-7Kq2xP9m?src=nfc");
  });

  it("источник: только ?src=nfc считается NFC, остальное — QR", () => {
    expect(parseScanVia("nfc")).toBe("nfc");
    expect(parseScanVia(["nfc", "qr"])).toBe("nfc");
    expect(parseScanVia(undefined)).toBe("qr");
    expect(parseScanVia("NFC")).toBe("qr");
    expect(parseScanVia("evil")).toBe("qr");
  });
});
