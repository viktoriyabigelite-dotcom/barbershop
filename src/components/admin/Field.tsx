import type { ComponentProps } from "react";

type Props = { name: string; label: string; hint?: string; error?: string } & (({ rows: number } & ComponentProps<"textarea">) | ({ rows?: undefined } & ComponentProps<"input">));

/** Поле формы с подписью, подсказкой и ошибкой. rows делает его многострочным. */
export function Field({ label, hint, error, ...props }: Props) {
  const id = `field-${props.name}`;
  const note = error ?? hint;
  const shared = { id, className: "field", "aria-invalid": Boolean(error), "aria-describedby": note ? `${id}-note` : undefined };
  return (
    <div>
      <label htmlFor={id} className="mb-2 block">
        {label}
      </label>
      {props.rows ? <textarea {...props} {...shared} /> : <input {...(props as ComponentProps<"input">)} {...shared} />}
      {note && (
        <p id={`${id}-note`} className={error ? "field-error" : "mt-2 text-steel"}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Кнопка сохранения с результатом рядом. */
export function SaveBar({ label, save }: { label: string; save: { status: string; error?: string; saving: boolean } }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <button type="submit" disabled={save.saving} className="btn cursor-pointer disabled:cursor-wait disabled:opacity-60">
        {save.saving ? "Сохраняем…" : label}
      </button>
      <Notice save={save} />
    </div>
  );
}

export function Notice({ save, done = "Сохранено" }: { save: { status: string; error?: string }; done?: string }) {
  return (
    <p role={save.status === "failed" ? "alert" : "status"} className={save.status === "failed" ? "text-[#ff9d86]" : "text-tonic"}>
      {save.status === "failed" ? save.error : save.status === "saved" ? done : ""}
    </p>
  );
}

/** Число из поля формы. Пустое поле: null. */
export const readNumber = (data: FormData, name: string) => {
  const value = String(data.get(name) ?? "").trim();
  return value === "" ? null : Number(value);
};
export const readText = (data: FormData, name: string) => String(data.get(name) ?? "");
/** В форме сумы, на сервере тийины. */
export const readPrice = (data: FormData, name: string) => {
  const sum = readNumber(data, name);
  return sum === null ? null : Math.round(sum * 100);
};
