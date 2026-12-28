"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { offerOf, type Barber, type Service } from "@/lib/catalog";
import { createBooking, HORIZON_DAYS, slotsFor } from "@/lib/demo-booking";
import { addDays, shopNow } from "@/lib/time";
import { StepBarber } from "./StepBarber";
import { StepConfirm } from "./StepConfirm";
import { StepDetails } from "./StepDetails";
import { StepService } from "./StepService";
import { StepTime } from "./StepTime";
import { Success } from "./Success";
import { Ticket } from "./Ticket";
import { STEPS, STEP_TITLES, type Choice, type Contact, type FullChoice, type Step } from "./types";

type Catalog = { services: Service[]; barbers: Barber[] };

export type Notice = "taken" | "unfit" | null;

const isFull = (choice: Choice): choice is FullChoice => Boolean(choice.service && choice.barber && choice.date && choice.time);

/** Выбор хранится в адресе, поэтому работают кнопка «Назад» и ссылки с предвыбором. */
function readChoice(params: URLSearchParams, { services, barbers }: Catalog): Choice {
  const service = services.find(({ slug }) => slug === params.get("service"));
  const found = barbers.find(({ slug }) => slug === params.get("barber"));
  const offer = service && offerOf(service, found);
  const barber = service && !offer ? undefined : found;
  const date = params.get("date") ?? "";
  const time = params.get("time") ?? "";
  const now = shopNow();
  const today = now.date;
  const known = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= today && date < addDays(today, HORIZON_DAYS);
  const free = !offer || !barber || !known || slotsFor(barber, date, offer.durationMin, now).includes(time);
  return {
    service,
    barber,
    date: barber && known ? date : undefined,
    time: barber && known && free && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : undefined,
  };
}

export function BookingFlow(catalog: Catalog) {
  const params = useSearchParams();
  const demo = params.get("demo");
  const choice = readChoice(params, catalog);
  const [contact, setContact] = useState<Contact | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [sending, setSending] = useState(false);
  const [conflicts, setConflicts] = useState(0);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<{ token: string; choice: FullChoice; contact: Contact } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const missing: Step = !choice.service ? "service" : !choice.barber ? "barber" : !choice.date || !choice.time ? "time" : !contact ? "details" : "confirm";
  const requested = STEPS.find((step) => step === params.get("step"));
  const step = requested && STEPS.indexOf(requested) <= STEPS.indexOf(missing) ? requested : missing;
  const index = STEPS.indexOf(step);

  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    window.history.pushState(null, "", `?${next}`);
  };

  const pick = (patch: { service?: string; barber?: string }) => {
    const service = patch.service ? catalog.services.find(({ slug }) => slug === patch.service) : choice.service;
    let barber = patch.barber ? catalog.barbers.find(({ slug }) => slug === patch.barber) : choice.barber;
    const offer = service && offerOf(service, barber);
    if (service && !offer) barber = undefined;
    const { date, time } = choice;
    const fits = !time || !date || !barber || !offer || slotsFor(barber, date, offer.durationMin, shopNow()).includes(time);
    if (time && !fits) setNotice("unfit");
    go({ service: service?.slug ?? null, barber: barber?.slug ?? null, ...(fits && barber ? {} : { time: null }), step: null });
  };

  const submit = async () => {
    if (!isFull(choice) || !contact || sending) return;
    setSending(true);
    setFailed(false);
    try {
      const { barber, date, time, service } = choice;
      const result = await createBooking(barber, date, time, offerOf(service, barber)?.durationMin ?? service.durationMin, shopNow(), demo === "taken" && conflicts === 0);
      if (result.ok) {
        setDone({ token: result.token, choice, contact });
        window.scrollTo({ top: 0, behavior: "instant" });
      } else {
        setConflicts((count) => count + 1);
        setNotice("taken");
        go({ time: null, step: null });
      }
    } catch {
      setFailed(true);
    } finally {
      setSending(false);
    }
  };

  if (done) return <Success {...done} />;

  return (
    <div className="gutter grid gap-12 pt-24 pb-24 lg:grid-cols-[1fr_22rem] lg:gap-20 lg:pt-32">
      <h1 className="sr-only">Онлайн-запись</h1>
      <div className="min-w-0">
        <div className="flex min-h-11 items-center gap-5 text-steel">
          {index > 0 && (
            <button type="button" className="link cursor-pointer py-2" onClick={() => go({ step: STEPS[index - 1] ?? null })}>
              Назад
            </button>
          )}
          <p>
            Шаг {index + 1} из {STEPS.length}
          </p>
        </div>
        <h2 ref={heading} tabIndex={-1} className="display mt-3 mb-8 text-[clamp(3.25rem,9vw,8.5rem)] outline-none md:mb-12">
          {STEP_TITLES[step]}
        </h2>
        {step === "service" && <StepService services={catalog.services} barber={choice.barber} selected={choice.service} onPick={(service) => pick({ service })} />}
        {step === "barber" && choice.service && <StepBarber barbers={catalog.barbers} service={choice.service} selected={choice.barber} onPick={(barber) => pick({ barber })} />}
        {step === "time" && choice.service && choice.barber && (
          <StepTime
            key={`${choice.barber.slug}-${choice.service.slug}-${conflicts}`}
            barber={choice.barber}
            minutes={offerOf(choice.service, choice.barber)?.durationMin ?? choice.service.durationMin}
            initialDate={choice.date}
            selectedTime={choice.time}
            notice={notice}
            failFirst={demo === "error"}
            onPick={(date, time) => {
              setNotice(null);
              go({ date, time, step: null });
            }}
            onOtherBarber={() => {
              setNotice(null);
              go({ step: "barber" });
            }}
          />
        )}
        {step === "details" && (
          <StepDetails
            initial={contact}
            onSubmit={(value) => {
              setContact(value);
              go({ step: "confirm" });
            }}
          />
        )}
        {step === "confirm" && contact && isFull(choice) && (
          <StepConfirm choice={choice} contact={contact} sending={sending} failed={failed} onSubmit={() => void submit()} />
        )}
      </div>
      <aside aria-label="Ваш выбор" className="lg:sticky lg:top-28 lg:self-start">
        <Ticket choice={choice} contact={contact} onEdit={sending ? undefined : (target) => go({ step: target })} />
      </aside>
    </div>
  );
}
