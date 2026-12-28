"use client";

import type { FormEvent } from "react";
import { Field, readText, SaveBar } from "./Field";
import { send, useSave } from "./use-save";

export function AccessForm({ barberId, login }: { barberId: string; login: string | null }) {
  const save = useSave();
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void save.run(async () => {
      await send("PUT", `barbers/${barberId}/access`, { login: readText(data, "login"), password: readText(data, "password") });
      const password = form.elements.namedItem("password");
      if (password instanceof HTMLInputElement) password.value = "";
    });
  };
  return (
    <form onSubmit={submit} className="mt-4 max-w-3xl space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="login" label="Логин" hint="Латинские буквы и цифры" required maxLength={60} autoComplete="off" autoCapitalize="none" spellCheck={false} defaultValue={login ?? ""} error={save.fields.login} />
        <Field name="password" label="Новый пароль" hint="От 12 символов. Передайте его мастеру лично" type="password" required minLength={12} maxLength={200} autoComplete="new-password" error={save.fields.password} />
      </div>
      <SaveBar label={login ? "Сменить доступ" : "Открыть доступ"} save={save} />
    </form>
  );
}
