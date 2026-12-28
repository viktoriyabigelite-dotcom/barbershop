"use client";

import { useState, type FormEvent } from "react";
import { ApiError, signIn } from "@/lib/api";
import { HOME } from "@/lib/roles";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending) return;
    const data = new FormData(event.currentTarget);
    setSending(true);
    setError(null);
    try {
      const { role } = await signIn(String(data.get("login")), String(data.get("password")));
      // Полная загрузка: в памяти браузера не остаётся страниц прежнего пользователя.
      window.location.replace(HOME[role]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Не удалось войти. Проверьте интернет и попробуйте ещё раз.");
      setSending(false);
    }
  };

  return (
    <form method="post" onSubmit={(event) => void submit(event)} className="mt-10 space-y-6">
      <div>
        <label htmlFor="login" className="mb-2 block">
          Логин
        </label>
        <input id="login" name="login" required maxLength={100} autoComplete="username" autoCapitalize="none" spellCheck={false} className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-2 block">
          Пароль
        </label>
        <input id="password" name="password" type="password" required maxLength={200} autoComplete="current-password" className="field" />
      </div>
      {error && (
        <p role="alert" className="border-2 border-tonic px-5 py-4">
          {error}
        </p>
      )}
      <button type="submit" disabled={sending} className="btn w-full cursor-pointer disabled:cursor-wait disabled:opacity-60">
        {sending ? "Входим…" : "Войти"}
      </button>
    </form>
  );
}
