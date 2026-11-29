import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./ApiError";
import { applyApiErrorToForm } from "./formErrors";

describe("applyApiErrorToForm", () => {
  it("ubica Validation.Failed en los campos mapeados", () => {
    const setError = vi.fn();
    const error = new ApiError(400, {
      code: "Validation.Failed",
      errors: { email: ["Ingresá un correo válido."], code: ["Ingresá el código."] },
    });

    expect(applyApiErrorToForm(error, setError, { email: "contactEmail", code: "verificationCode" })).toBe(true);
    expect(setError).toHaveBeenCalledWith("contactEmail", { type: "server", message: "Ingresá un correo válido." });
    expect(setError).toHaveBeenCalledWith("verificationCode", { type: "server", message: "Ingresá el código." });
  });

  it("también ubica los errors adjuntos a un código de negocio", () => {
    const setError = vi.fn();
    const error = new ApiError(409, {
      code: "Users.Email.AlreadyTaken",
      errors: { email: ["Ese correo ya está en uso."] },
    });

    expect(applyApiErrorToForm(error, setError, { email: "email" })).toBe(true);
    expect(setError).toHaveBeenCalledWith("email", { type: "server", message: "Ese correo ya está en uso." });
  });

  it("devuelve false si no hay errores por campo", () => {
    const setError = vi.fn();
    expect(applyApiErrorToForm(new ApiError(429, { code: "Http.TooManyRequests" }), setError, {})).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it("deja el error general disponible si algún campo no encaja en el formulario", () => {
    const setError = vi.fn();
    const error = new ApiError(400, {
      code: "Validation.Failed",
      errors: { email: ["Correo inválido"], unknown: ["Valor inválido"] },
    });

    expect(applyApiErrorToForm(error, setError, { email: "email" })).toBe(false);
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith("email", { type: "server", message: "Correo inválido" });
  });

  it("ubica un código de negocio vía codeFieldMap usando detail o un texto propio, sin fabricar new ApiError", () => {
    const setError = vi.fn();
    const byDetail = new ApiError(400, { code: "Tenancy.Tenant.NameTooLong", detail: "El nombre es demasiado largo." });
    expect(applyApiErrorToForm(byDetail, setError, {}, { "Tenancy.Tenant.NameTooLong": "name" })).toBe(true);
    expect(setError).toHaveBeenCalledWith("name", { type: "server", message: "El nombre es demasiado largo." });

    setError.mockClear();
    const byCustomText = new ApiError(409, { code: "Platform.Operator.InvitationExists", detail: "Detalle ignorado" });
    expect(applyApiErrorToForm(byCustomText, setError, {}, {
      "Platform.Operator.InvitationExists": { field: "email", message: "Ese correo ya tiene una invitación." },
    })).toBe(true);
    expect(setError).toHaveBeenCalledWith("email", { type: "server", message: "Ese correo ya tiene una invitación." });

    setError.mockClear();
    const withoutDetail = new ApiError(400, { code: "Tenancy.Tenant.NameTooLong" });
    expect(applyApiErrorToForm(withoutDetail, setError, {}, { "Tenancy.Tenant.NameTooLong": "name" })).toBe(false);
    expect(setError).not.toHaveBeenCalled();

    setError.mockClear();
    const withUnmappedErrors = new ApiError(400, {
      code: "Tenancy.Tenant.NameTooLong",
      detail: "El nombre es demasiado largo.",
      errors: { unknown: ["Dato inválido"] },
    });
    expect(applyApiErrorToForm(withUnmappedErrors, setError, { name: "name" }, { "Tenancy.Tenant.NameTooLong": "name" })).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
