import { describe, expect, it } from "vitest";
import policy from "../default.json";

describe("shared Renovate merge policy", () => {
  it("requires owner approval and manual merging for every major manager", () => {
    expect(policy.major).toEqual({
      dependencyDashboardApproval: true,
      automerge: false,
    });
    const appliesToMajor = (rule: (typeof policy.packageRules)[number]) =>
      !rule.matchUpdateTypes || rule.matchUpdateTypes.includes("major");
    expect(
      policy.packageRules.filter(
        (rule) => appliesToMajor(rule) && "automerge" in rule && rule.automerge === true,
      ),
    ).toEqual([]);
  });

  it("exempts only toolchain majors from Dashboard approval, never from the owner merge", () => {
    const toolchainManagers = new Set(["github-actions", "mise", "nvm", "bun-version", "pyenv"]);
    const exempt = policy.packageRules.filter(
      (rule) => "dependencyDashboardApproval" in rule && rule.dependencyDashboardApproval === false,
    );
    expect(exempt.length).toBeGreaterThan(0);
    for (const rule of exempt) {
      expect(rule.matchUpdateTypes).toEqual(["major"]);
      expect("automerge" in rule && rule.automerge).toBe(false);
      const managers = "matchManagers" in rule ? rule.matchManagers : undefined;
      const depNames = "matchDepNames" in rule ? rule.matchDepNames : undefined;
      expect(Boolean(managers) !== Boolean(depNames)).toBe(true);
      if (managers) expect(managers.every((m) => toolchainManagers.has(m))).toBe(true);
    }
  });

  it("keeps ordinary updates eligible without opting unprotected consumers into native merging", () => {
    expect(policy.automerge).toBe(true);
    expect(policy.automergeType).toBe("pr");
    expect(policy.platformAutomerge).toBe(false);
    expect(policy.prConcurrentLimit).toBe(3);
    expect(policy.vulnerabilityAlerts.enabled).toBe(true);
  });
});
