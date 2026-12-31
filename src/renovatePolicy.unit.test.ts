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

describe("weekly CI and digest batching", () => {
  it("keeps all digest updates in one manager-independent weekly group", () => {
    const group = policy.packageRules.find((rule) => rule.groupName === "digest updates");
    expect(group).toMatchObject({
      matchUpdateTypes: ["digest"],
      schedule: ["* 0-6 * * 1"],
    });
    expect(group).not.toHaveProperty("matchManagers");
  });

  it("batches routine GitHub Actions updates without including majors or splitting digest updates", () => {
    const group = policy.packageRules.find((rule) => rule.groupName === "GitHub Actions");
    expect(group).toMatchObject({
      matchManagers: ["github-actions"],
      matchUpdateTypes: ["minor", "patch", "pin", "pinDigest"],
      schedule: ["* 0-6 * * 1"],
    });
    expect(policy.schedule).toEqual(["* 0-6 * * *"]);
    expect(policy.rebaseWhen).toBe("behind-base-branch");
    expect(policy.lockFileMaintenance.enabled).toBe(true);
    expect(policy.vulnerabilityAlerts.enabled).toBe(true);
  });
});

describe("packages pinned to commits on publish branches", () => {
  // The npm name in package.json on each dist/* branch, read 2026-12-31.
  const published = [
    "@moritzbrantner/ui", // ui dist/ui
    "@moenarch/editor-core", // editor-core dist/editor-core
    "@moritzbrantner/analysis-workbench", // platform-packages dist/analysis-workbench
    "@moritzbrantner/i18n", // platform-packages dist/i18n
    "@moritzbrantner/graph-editor", // graph-editor dist/graph-editor
    "react-render-budget", // react-render-budget dist/react-render-budget
    "@moritzbrantner/input-bindings", // input-bindings dist/input-bindings
    "@moritzbrantner/input-bindings-react",
    "@moritzbrantner/input-bindings-runtime",
    "@moritzbrantner/input-bindings-web",
    "@moritzbrantner/three-d-renderer", // 3d-lab dist/three-d-renderer
    "@moritzbrantner/game-audio", // game-audio dist/game-audio
    "@moritzbrantner/three-lighting", // render-engine dist/three-lighting
  ];
  const rule = policy.packageRules.find(
    (entry) => entry.enabled === false && entry.matchUpdateTypes?.includes("digest"),
  );
  // Renovate reads a pattern between slashes as a regular expression and any other as a name.
  const matches = (name: string) =>
    (rule?.matchDepNames ?? []).some((pattern) =>
      pattern.startsWith("/") && pattern.endsWith("/")
        ? new RegExp(pattern.slice(1, -1)).test(name)
        : pattern === name,
    );

  it("disables digest updates for every package published on a dist branch", () => {
    expect(published.filter((name) => !matches(name))).toEqual([]);
  });

  it("matches the dependency name, because the package name of a github: pin is its repository", () => {
    expect(rule).not.toHaveProperty("matchPackageNames");
  });

  it("leaves packages that are installable from their default branch on digest updates", () => {
    expect(["@moritzbrantner/charts", "@moritzbrantner/tables"].filter(matches)).toEqual([]);
  });
});

describe("verified Wasm CLI version tracking", () => {
  const workflow = [
    "      - uses: moritzbrantner/reusable-workflows/.github/actions/install-verified-wasm-cli@e60855ad67f3dad72c283c355d544d6d296241d7",
    "        with:",
    "          tool: wasm-bindgen",
    '          version: "0.2.129"',
    "      - uses: moritzbrantner/reusable-workflows/.github/actions/install-verified-wasm-cli@e60855ad67f3dad72c283c355d544d6d296241d7",
    "        with:",
    "          tool: wasm-pack",
    '          version: "0.14.0"',
  ].join("\n");

  const extract = (depName: string) => {
    const manager = policy.customManagers.find((entry) => entry.depNameTemplate === depName);
    expect(manager).toBeDefined();
    // Renovate's named groups use the same syntax as JavaScript's.
    const pattern = new RegExp(manager!.matchStrings[0], "g");
    return [...workflow.matchAll(pattern)].map((match) => match.groups?.currentValue);
  };

  it("reads the wasm-bindgen CLI input as the wasm-bindgen-cli crate so it joins the wasm-bindgen group", () => {
    expect(extract("wasm-bindgen-cli")).toEqual(["0.2.129"]);
    const group = policy.packageRules.find((rule) => rule.groupName === "wasm-bindgen");
    expect(group?.matchPackageNames).toContain("wasm-bindgen-cli");
  });

  it("reads the wasm-pack input", () => {
    expect(extract("wasm-pack")).toEqual(["0.14.0"]);
  });
});
