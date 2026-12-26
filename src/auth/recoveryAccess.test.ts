import { beforeEach, describe, expect, it } from "vitest";
import { mainSiteHost, publicSiteHost } from "@/tenancy/publicSite";
import { recoveryAccess, recoveryOrganization, rememberRecoveryAccess } from "./recoveryAccess";

describe("recoveryAccess", () => {
  beforeEach(() => sessionStorage.clear());

  it.each(["business", "platform"])("storefront siempre pide Consumer aunque el último acceso sea %s", (access) => {
    rememberRecoveryAccess(access);
    for (const path of ["/", "/cuenta", "/org", "/plataforma"]) {
      expect(recoveryAccess(path, publicSiteHost("grupo-delta"))).toBe("consumer");
    }
  });

  it("el principal conserva rutas privadas explícitas y el acceso previo de cuenta", () => {
    rememberRecoveryAccess("platform");
    expect(recoveryAccess("/cuenta", mainSiteHost)).toBe("platform");
    expect(recoveryAccess("/org", mainSiteHost)).toBe("business");
    expect(recoveryAccess("/", mainSiteHost)).toBe("consumer");
  });

  // En el teléfono las carpetas de formularios están en «Más»: al recargar ahí hay que seguir en la organización.
  it.each(["/mas", "/avisos"])("al recargar %s sigue en el perfil que estaba abierto", (path) => {
    expect(recoveryAccess(path, mainSiteHost)).toBe("consumer");
    rememberRecoveryAccess("business", "org-a");
    expect(recoveryAccess(path, mainSiteHost)).toBe("business");
    rememberRecoveryAccess("consumer");
    expect(recoveryAccess(path, mainSiteHost)).toBe("consumer");
  });

  it("recuerda la organización junto al acceso, solo su id, y la olvida al pasar a otro perfil", () => {
    rememberRecoveryAccess("business", "org-a");
    expect({ ...sessionStorage }).toEqual({ "arquitecturabasemt.last-access": "business:org-a" });
    expect(recoveryAccess("/cuenta", mainSiteHost)).toBe("business");
    expect(recoveryOrganization("business")).toBe("org-a");
    expect(recoveryOrganization("consumer")).toBeUndefined();
    rememberRecoveryAccess("consumer", "personal");
    expect(recoveryAccess("/cuenta", mainSiteHost)).toBe("consumer");
    expect(recoveryOrganization("business")).toBeUndefined();
  });

  it("en el principal respeta el acceso pedido en la dirección y en storefront lo ignora", () => {
    expect(recoveryAccess("/aceptar-terminos", mainSiteHost, "?resume=1&access=business")).toBe("business");
    expect(recoveryAccess("/aceptar-terminos", mainSiteHost, "?resume=1&access=platform")).toBe("platform");
    expect(recoveryAccess("/aceptar-terminos", publicSiteHost("grupo-delta"), "?resume=1&access=business")).toBe("consumer");
  });
});
