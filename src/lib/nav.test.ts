import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ALL_NAVS, type NavIcon } from "./nav.ts";

const VALID_ICONS: NavIcon[] = ["dashboard", "orders", "lines", "shifts", "users"];

describe("sidebar navigation", () => {
  for (const [name, items] of Object.entries(ALL_NAVS)) {
    describe(name, () => {
      /**
       * Regression guard. These arrays are created in Server Components and
       * passed to the client AppShell. Putting a Lucide component in `icon`
       * builds and type-checks fine but blows up at request time with
       * "Only plain objects can be passed to Client Components".
       * A JSON round-trip is exactly the constraint React applies.
       */
      it("contains only data that can cross the server/client boundary", () => {
        assert.deepEqual(JSON.parse(JSON.stringify(items)), items);
      });

      it("uses icon names, never component references", () => {
        for (const item of items) {
          assert.equal(
            typeof item.icon,
            "string",
            `${item.label} must reference its icon by name`,
          );
          assert.ok(
            VALID_ICONS.includes(item.icon),
            `${item.label} uses unknown icon "${item.icon}"`,
          );
        }
      });

      it("has an absolute href and a label for every item", () => {
        for (const item of items) {
          assert.ok(item.href.startsWith("/"), `${item.label} needs an absolute href`);
          assert.ok(item.label.length > 0);
        }
      });

      it("has exactly one section root marked exact", () => {
        assert.equal(items.filter((i) => i.exact).length, 1);
      });
    });
  }
});
