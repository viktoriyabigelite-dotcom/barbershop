import { describe, expect, it } from "vitest";
import { freeSlug, toSlug } from "@/server/admin/slug";

describe("адрес страницы из названия", () => {
  it.each([
    ["Тимур", "timur"],
    ["Стрижка и борода", "strizhka-i-boroda"],
    ["  Ўткир «Pro»! ", "otkir-pro"],
    ["***", "item"],
  ])("%s → %s", (name, slug) => expect(toSlug(name)).toBe(slug));

  it("длинное название не оставляет дефис на конце и подходит форме записи", () => {
    expect(toSlug("очень длинная услуга ".repeat(10))).toMatch(/^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$/);
  });

  it("занятый адрес получает номер", () => {
    expect(freeSlug("timur", [])).toBe("timur");
    expect(freeSlug("timur", ["timur", "timur-2", "timurlan"])).toBe("timur-3");
  });
});
