"use client"

// From chatcn, chat, voice and agent UI for shadcn: https://chatcn.dev

import * as React from "react"
import { forwardRef, createElement, type SVGAttributes, type ForwardRefExoticComponent, type RefAttributes } from "react"
import { cn } from "@/lib/utils"

/** chatcn theme variables and utilities this file uses, light and dark. */
const CHATCN_CSS = ":root{--chatcn-accent:var(--chatcn-gray-1000);--chatcn-accent-fg:var(--chatcn-bg);--chatcn-alpha-300:oklch(0 0 0 / 0.08);--chatcn-alpha-400:oklch(0 0 0 / 0.1);--chatcn-alpha-500:oklch(0 0 0 / 0.14);--chatcn-bg:oklch(1 0 0);--chatcn-border:var(--chatcn-gray-400);--chatcn-border-strong:var(--chatcn-gray-600);--chatcn-card:oklch(1 0 0);--chatcn-ease-out:cubic-bezier(0.23, 1, 0.32, 1);--chatcn-ease-standard:ease;--chatcn-fg:var(--chatcn-gray-1000);--chatcn-fg-faint:var(--chatcn-gray-700);--chatcn-fg-muted:var(--chatcn-gray-900);--chatcn-fg-subtle:var(--chatcn-gray-800);--chatcn-fill:var(--chatcn-gray-100);--chatcn-fill-hover:var(--chatcn-gray-200);--chatcn-gray-100:oklch(0.970 0 0);--chatcn-gray-1000:oklch(0.145 0 0);--chatcn-gray-200:oklch(0.950 0 0);--chatcn-gray-400:oklch(0.910 0 0);--chatcn-gray-600:oklch(0.800 0 0);--chatcn-gray-700:oklch(0.700 0 0);--chatcn-gray-800:oklch(0.525 0 0);--chatcn-gray-900:oklch(0.440 0 0);--chatcn-inset:oklch(0.975 0 0);--chatcn-press-scale:0.97;--chatcn-press-scale-icon:0.94;--chatcn-primary:var(--chatcn-gray-1000);--chatcn-primary-fg:var(--chatcn-bg);--chatcn-primary-hover:var(--chatcn-gray-900);--chatcn-radius-lg:12px;--chatcn-radius-md:8px;--chatcn-radius-sm:6px;--chatcn-radius-xs:4px;--chatcn-shadow-sm:0 0 0 1px oklch(0 0 0 / 0.06), 0 1px 2px -1px oklch(0 0 0 / 0.06), 0 2px 4px oklch(0 0 0 / 0.04);--chatcn-shadow-xs:0 0 0 1px oklch(0 0 0 / 0.08), 0 1px 2px oklch(0 0 0 / 0.04)}.dark{--chatcn-accent:var(--chatcn-gray-1000);--chatcn-accent-fg:var(--chatcn-bg);--chatcn-alpha-300:oklch(1 0 0 / 0.09);--chatcn-alpha-400:oklch(1 0 0 / 0.11);--chatcn-alpha-500:oklch(1 0 0 / 0.16);--chatcn-bg:oklch(0.145 0 0);--chatcn-border:var(--chatcn-gray-400);--chatcn-border-strong:var(--chatcn-gray-600);--chatcn-card:oklch(0.175 0 0);--chatcn-fg:var(--chatcn-gray-1000);--chatcn-fg-faint:var(--chatcn-gray-700);--chatcn-fg-muted:var(--chatcn-gray-900);--chatcn-fg-subtle:var(--chatcn-gray-800);--chatcn-fill:var(--chatcn-gray-100);--chatcn-fill-hover:var(--chatcn-gray-200);--chatcn-gray-100:oklch(0.195 0 0);--chatcn-gray-1000:oklch(0.970 0 0);--chatcn-gray-200:oklch(0.225 0 0);--chatcn-gray-400:oklch(0.285 0 0);--chatcn-gray-600:oklch(0.410 0 0);--chatcn-gray-700:oklch(0.500 0 0);--chatcn-gray-800:oklch(0.620 0 0);--chatcn-gray-900:oklch(0.720 0 0);--chatcn-inset:oklch(0.155 0 0);--chatcn-primary:var(--chatcn-gray-1000);--chatcn-primary-fg:var(--chatcn-bg);--chatcn-primary-hover:var(--chatcn-gray-900);--chatcn-shadow-sm:0 0 0 1px oklch(1 0 0 / 0.08), inset 0 1px 0 oklch(1 0 0 / 0.03), 0 2px 4px oklch(0 0 0 / 0.4);--chatcn-shadow-xs:0 0 0 1px oklch(1 0 0 / 0.08), 0 1px 2px oklch(0 0 0 / 0.4)}.chatcn-focus{}.chatcn-focus:focus-visible{outline: 2px solid var(--chatcn-accent); outline-offset: 2px;}@media (prefers-reduced-motion: reduce){:root{--chatcn-press-scale:1;--chatcn-press-scale-icon:1;--chatcn-enter-scale:1}}"
if (typeof document !== "undefined" && !document.getElementById("chatcn-questionnaire")) {
  const style = document.createElement("style")
  style.id = "chatcn-questionnaire"
  style.textContent = CHATCN_CSS
  document.head.appendChild(style)
}

/* -------------------------------------------------------------------------------------------------
 * Types
 * -----------------------------------------------------------------------------------------------*/

export interface QuestionnaireOption {
  id: string
  label: string
  description?: string
}

export interface QuestionnaireQuestion {
  id: string
  type: "single" | "multi" | "text"
  title: string
  description?: string
  options?: QuestionnaireOption[]
  /** Adds an Other choice with its own text field. */
  allowOther?: boolean
  /** Placeholder for text answers and Other. End it with an ellipsis. */
  placeholder?: string
  /** Hides Skip for this question. */
  required?: boolean
}

export interface QuestionnaireAnswer {
  /** Option ids, for single and multi. */
  choices?: string[]
  /** Text typed into Other. */
  other?: string
  /** Text answer, for `text`. */
  text?: string
  skipped?: boolean
}

export type QuestionnaireAnswers = Record<string, QuestionnaireAnswer>

/* -------------------------------------------------------------------------------------------------
 * Questionnaire
 * -----------------------------------------------------------------------------------------------*/

export interface QuestionnaireProps
  extends Omit<React.ComponentProps<"section">, "title" | "onSubmit" | "defaultValue"> {
  questions: QuestionnaireQuestion[]
  /** Heading above the questions, for example "A few questions before I plan". */
  title?: React.ReactNode
  value?: QuestionnaireAnswers
  defaultValue?: QuestionnaireAnswers
  onValueChange?: (answers: QuestionnaireAnswers) => void
  /** Called from the summary with every answer. */
  onSubmit?: (answers: QuestionnaireAnswers) => void
  /** Shows Skip all in the header. The agent goes ahead with its own assumptions. */
  onDismiss?: () => void
  /** Show the answered state: a compact read-only summary. */
  submitted?: boolean
  /** Label of the final button. Default "Send answers". */
  submitLabel?: string
}

/* -------------------------------------------------------------------------------------------------
 * Helpers
 * -----------------------------------------------------------------------------------------------*/

const OTHER = "__other"

function isAnswered(q: QuestionnaireQuestion, a: QuestionnaireAnswer | undefined) {
  if (!a || a.skipped) return false
  if (q.type === "text") return (a.text ?? "").trim().length > 0
  const choices = a.choices ?? []
  if (choices.length === 0) return false
  if (choices.includes(OTHER) && choices.length === 1) return (a.other ?? "").trim().length > 0
  return true
}

interface IconProps extends SVGAttributes<SVGSVGElement> {
  /** Width and height. Number means px. Default 24. */
  size?: number | string
  /** Stroke width in viewBox units (24 grid). Default 1.5. */
  strokeWidth?: number | string
  /** Keep the rendered stroke at `strokeWidth` px at any size. */
  absoluteStrokeWidth?: boolean
  /** Stroke color. Default currentColor. */
  color?: string
  /** Accessible name. Renders <title> and sets role="img"; without it the icon is aria-hidden. */
  title?: string
}

type Icon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>

/** Shape elements an icon may contain. */
type IconElement = "path" | "circle" | "rect" | "ellipse" | "line" | "polyline" | "polygon"

/** An icon's drawing: a flat list of [element, attributes] pairs, lucide compatible. */
type IconNode = ReadonlyArray<readonly [IconElement, Readonly<Record<string, string>>]>

const toPascal = (name: string): string =>
  name
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")

/**
 * Builds a React icon component from an icon node.
 * `name` is the kebab-case icon name, used for the class `chatcn-icon-<name>` and displayName.
 */
function createIcon(name: string, iconNode: IconNode): Icon {
  // biome-ignore lint/correctness/noComponentHookFactories: runs once per icon at module load
  const Component = forwardRef<SVGSVGElement, IconProps>(function ChatcnIcon(
    {
      size = 24,
      strokeWidth = 1.5,
      absoluteStrokeWidth = false,
      color = "currentColor",
      title,
      className,
      children,
      ...rest
    },
    ref,
  ) {
    const stroke = absoluteStrokeWidth
      ? (Number(strokeWidth) * 24) / Number.parseFloat(String(size))
      : strokeWidth
    const labelled = Boolean(title || rest["aria-label"] || rest["aria-labelledby"])
    return createElement(
      "svg",
      {
        ref,
        xmlns: "http://www.w3.org/2000/svg",
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        fill: "none",
        stroke: color,
        strokeWidth: stroke,
        strokeLinecap: "round",
        strokeLinejoin: "round",
        "data-slot": "icon",
        className: className
          ? `chatcn-icon chatcn-icon-${name} ${className}`
          : `chatcn-icon chatcn-icon-${name}`,
        ...(labelled ? { role: "img" } : { "aria-hidden": true }),
        ...rest,
      },
      title ? createElement("title", null, title) : null,
      ...iconNode.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs })),
      children,
    )
  })
  Component.displayName = `${toPascal(name)}Icon`
  return Component
}

const iconNode: IconNode = [
  ["path", {"d":"m4.5 12.75 3.23 3.23a2.5 2.5 0 0 0 3.54 0l8.48-8.48"}],
]

const CheckIcon: Icon = /* @__PURE__ */ createIcon("check", iconNode)

/** The answer as one readable line, for the summary and for the agent. */
function describeAnswer(q: QuestionnaireQuestion, a: QuestionnaireAnswer | undefined) {
  if (!a || a.skipped || !isAnswered(q, a)) return undefined
  if (q.type === "text") return a.text?.trim()
  return (a.choices ?? [])
    .map((id) =>
      id === OTHER ? (a.other ?? "").trim() : q.options?.find((o) => o.id === id)?.label,
    )
    .filter(Boolean)
    .join(", ")
}

const iconNode2: IconNode = [
  ["path", {"d":"M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0"}],
  ["path", {"d":"M9.34 9.04a2.75 2.75 0 1 1 4.04 3.09L12 13.5"}],
  ["path", {"d":"M12 16.75h.01"}],
]

const CircleHelpIcon: Icon = /* @__PURE__ */ createIcon("circle-help", iconNode2)

type ButtonVariant = "solid" | "outline" | "ghost" | "subtle"

type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon-xs" | "icon-sm" | "icon-md" | "icon-lg"

interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const base = cn(
  "chatcn-focus inline-flex shrink-0 items-center justify-center gap-1.5 font-medium whitespace-nowrap select-none",
  "ease-(--chatcn-ease-standard) transition-[background-color,color,scale] duration-150",
  "active:scale-(--chatcn-press-scale) active:duration-100 disabled:pointer-events-none disabled:opacity-50",
  "[&_svg]:pointer-events-none [&_svg]:shrink-0",
)

const variants: Record<ButtonVariant, string> = {
  solid: "bg-(color:--chatcn-primary) text-(color:--chatcn-primary-fg) hover:bg-(color:--chatcn-primary-hover)",
  outline: "bg-(color:--chatcn-card) text-(color:--chatcn-fg) shadow-(--chatcn-shadow-xs) hover:bg-(color:--chatcn-fill-hover)",
  ghost: "text-(color:--chatcn-fg-muted) hover:bg-(color:--chatcn-fill-hover) hover:text-(color:--chatcn-fg)",
  subtle: "bg-(color:--chatcn-fill) text-(color:--chatcn-fg) hover:bg-(color:--chatcn-fill-hover)",
}

// Heights follow the control scale: 24, 28, 32, 36. Radii stay concentric inside 12 px surfaces.
const sizes: Record<ButtonSize, string> = {
  xs: "h-6 rounded-(--chatcn-radius-sm) px-2 text-[0.75rem]/[1rem] [&_svg]:size-3.5",
  sm: "h-7 rounded-(--chatcn-radius-sm) px-2.5 text-[0.8125rem]/[1.25rem] [&_svg]:size-3.5",
  md: "h-8 rounded-(--chatcn-radius-md) px-3 text-[0.875rem]/[1.25rem] tracking-[-0.003em] [&_svg]:size-4",
  lg: "h-9 rounded-(--chatcn-radius-md) px-3.5 text-[0.875rem]/[1.25rem] tracking-[-0.003em] [&_svg]:size-4",
  "icon-xs": "size-6 rounded-(--chatcn-radius-sm) active:scale-(--chatcn-press-scale-icon) [&_svg]:size-3.5",
  "icon-sm": "size-7 rounded-(--chatcn-radius-sm) active:scale-(--chatcn-press-scale-icon) [&_svg]:size-3.5",
  "icon-md": "size-8 rounded-(--chatcn-radius-md) active:scale-(--chatcn-press-scale-icon) [&_svg]:size-4",
  "icon-lg": "size-9 rounded-(--chatcn-radius-md) active:scale-(--chatcn-press-scale-icon) [&_svg]:size-4",
}

/** Class names for anything that should look like a button, such as a link. */
function buttonVariants({
  variant = "ghost",
  size = "md",
}: {
  variant?: ButtonVariant
  size?: ButtonSize
} = {}) {
  return cn(base, variants[variant], sizes[size])
}

function Button({
  variant = "ghost",
  size = "md",
  type = "button",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-slot="button"
      data-variant={variant}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "rounded-(--chatcn-radius-xs) bg-(color:--chatcn-fill) text-[0.75rem]/[1rem] text-(color:--chatcn-fg-subtle) inline-flex h-5 min-w-5 items-center justify-center px-1 font-sans tabular-nums shadow-[inset_0_-1px_0_var(--chatcn-alpha-300)]",
        className,
      )}
      {...props}
    />
  )
}

/* -------------------------------------------------------------------------------------------------
 * Option row
 * -----------------------------------------------------------------------------------------------*/

function OptionRow({
  index,
  label,
  description,
  multi,
  checked,
  tabbable,
  onToggle,
  children,
}: {
  index: number
  tabbable: boolean
  label: string
  description?: string
  multi: boolean
  checked: boolean
  onToggle: () => void
  children?: React.ReactNode
}) {
  return (
    <div
      data-slot="questionnaire-option"
      data-checked={checked ? "" : undefined}
      className={cn(
        "rounded-(--chatcn-radius-md) group/option relative flex flex-col",
        "ease-(--chatcn-ease-standard) transition-colors duration-150",
        checked ? "bg-(color:--chatcn-fill)" : "hover:bg-(color:--chatcn-fill-hover)",
      )}
    >
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is checkbox or radio, both support aria-checked */}
      <button
        type="button"
        role={multi ? "checkbox" : "radio"}
        aria-checked={checked}
        data-option-index={index}
        tabIndex={tabbable ? 0 : -1}
        onClick={onToggle}
        className={cn(
          // Even padding on fine pointers; a 44 px floor on touch.
          "rounded-(--chatcn-radius-md) flex w-full items-start gap-3 px-2.5 py-2.5 text-start outline-none pointer-coarse:min-h-11",
          "focus-visible:outline-(color:--chatcn-accent) focus-visible:outline-2 focus-visible:-outline-offset-2",
        )}
      >
        <Kbd
          aria-hidden="true"
          className={cn(
            "mt-px shrink-0",
            checked && "bg-(color:--chatcn-accent) text-(color:--chatcn-accent-fg) shadow-none",
          )}
        >
          {index + 1}
        </Kbd>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[0.875rem]/[1.25rem] tracking-[-0.003em] text-(color:--chatcn-fg)">{label}</span>
          {description ? (
            <span className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-subtle) text-pretty">{description}</span>
          ) : null}
        </span>
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 grid size-4 shrink-0 place-items-center [&_svg]:size-3",
            "ease-(--chatcn-ease-out) transition-[background-color,box-shadow] duration-150",
            multi ? "rounded-[4px]" : "rounded-full",
            checked
              ? multi
                ? "bg-(color:--chatcn-accent) text-(color:--chatcn-accent-fg)"
                : "shadow-[inset_0_0_0_5px_var(--chatcn-accent)]"
              : "shadow-[inset_0_0_0_1px_var(--chatcn-border-strong)]",
          )}
        >
          {multi ? (
            <CheckIcon
              strokeWidth={2}
              className={cn(
                "ease-(--chatcn-ease-out) transition-[opacity,scale] duration-150",
                checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
              )}
            />
          ) : null}
        </span>
      </button>
      {children}
    </div>
  )
}

/** Roving tab stop: the first picked choice, or the first choice. */
function tabIndexFor(q: QuestionnaireQuestion, a: QuestionnaireAnswer | undefined) {
  const first = a?.choices?.[0]
  if (!first) return 0
  if (first === OTHER) return q.options?.length ?? 0
  return Math.max(0, q.options?.findIndex((o) => o.id === first) ?? 0)
}

const iconNode3: IconNode = [
  ["path", {"d":"m11.5 5.5-4.73 4.73a2.5 2.5 0 0 0 0 3.54l4.73 4.73"}],
  ["path", {"d":"M19 12h-9"}],
]

const ArrowLeftIcon: Icon = /* @__PURE__ */ createIcon("arrow-left", iconNode3)

/**
 * Clarifying questions from the agent, one at a time: single choice, multiple choice and free
 * text, with Other, Skip, Back and Next, a 1 of 3 stepper and a summary before sending.
 *
 * Keyboard: arrows move between choices, number keys pick, Enter goes on. Keyboard steps swap
 * instantly; pointer steps slide 8 px with a 180 ms crossfade so the direction reads.
 */
export function Questionnaire({
  questions,
  title = "A few questions before I start",
  value: valueProp,
  defaultValue = {},
  onValueChange,
  onSubmit,
  onDismiss,
  submitted = false,
  submitLabel = "Send answers",
  className,
  ...props
}: QuestionnaireProps) {
  const [valueState, setValueState] = React.useState<QuestionnaireAnswers>(defaultValue)
  const answers = valueProp ?? valueState
  const [step, setStep] = React.useState(0)
  const [motion, setMotion] = React.useState<{ dir: 1 | -1; animate: boolean }>({
    dir: 1,
    animate: false,
  })
  const rootRef = React.useRef<HTMLElement>(null)
  const bodyRef = React.useRef<HTMLDivElement>(null)
  const headingId = React.useId()
  const total = questions.length
  const reviewing = step >= total
  const question = questions[step]
  const answer = question ? answers[question.id] : undefined

  const setAnswer = (id: string, next: QuestionnaireAnswer) => {
    const out = { ...answers, [id]: next }
    if (valueProp === undefined) setValueState(out)
    onValueChange?.(out)
  }

  const go = (to: number, keyboard: boolean) => {
    const target = Math.max(0, Math.min(total, to))
    if (target === step) return
    setMotion({ dir: target > step ? 1 : -1, animate: !keyboard })
    setStep(target)
  }

  // After a step change, keep keyboard users where they were: on the first choice or the field.
  const focusedInside = React.useRef(false)
  React.useEffect(() => {
    if (!focusedInside.current) return
    const body = bodyRef.current
    if (!body) return
    const target =
      body.querySelector<HTMLElement>("[aria-checked=true]") ??
      body.querySelector<HTMLElement>("[data-option-index='0'], textarea, [data-autofocus]")
    target?.focus({ preventScroll: true })
  }, [step])

  const toggle = (q: QuestionnaireQuestion, id: string) => {
    const current = answers[q.id]?.choices ?? []
    let choices: string[]
    if (q.type === "multi") {
      choices = current.includes(id) ? current.filter((c) => c !== id) : [...current, id]
    } else {
      choices = current.includes(id) ? current : [id]
    }
    setAnswer(q.id, { ...answers[q.id], choices, skipped: false })
    if (id === OTHER && choices.includes(OTHER)) {
      // Give the Other field focus once it renders.
      requestAnimationFrame(() =>
        bodyRef.current
          ?.querySelector<HTMLInputElement>("[data-slot=questionnaire-other]")
          ?.focus({ preventScroll: true }),
      )
    }
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!question || reviewing || question.type === "text") return
    const target = event.target as HTMLElement
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
    const options = Array.from(
      bodyRef.current?.querySelectorAll<HTMLButtonElement>("[data-option-index]") ?? [],
    )
    const i = options.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      const next =
        i === -1
          ? 0
          : event.key === "ArrowDown"
            ? (i + 1) % options.length
            : (i - 1 + options.length) % options.length
      options[next]?.focus()
      return
    }
    const n = Number.parseInt(event.key, 10)
    if (!Number.isNaN(n) && n >= 1 && n <= options.length) {
      event.preventDefault()
      options[n - 1]?.focus()
      options[n - 1]?.click()
      return
    }
    if (event.key === "Enter" && !event.metaKey) {
      const onOption = target.dataset.optionIndex !== undefined
      if (onOption) {
        event.preventDefault()
        // Enter on an unpicked single choice picks it; on a picked one, or in multi, it goes on.
        const picked = target.getAttribute("aria-checked") === "true"
        if (question.type === "single" && !picked) target.click()
        else if (isAnswered(question, answer)) go(step + 1, true)
        else target.click()
      } else if (isAnswered(question, answer) && target.tagName !== "BUTTON") {
        event.preventDefault()
        go(step + 1, true)
      }
    }
  }

  /* --- Submitted: compact read-only summary ----------------------------------------------- */

  if (submitted) {
    const answered = questions.filter((q) => isAnswered(q, answers[q.id])).length
    return (
      <section
        aria-labelledby={headingId}
        data-slot="questionnaire"
        data-state-submitted=""
        className={cn("flex flex-col gap-2", className)}
        {...props}
      >
        <p id={headingId} className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-subtle) flex items-center gap-2">
          <CheckIcon aria-hidden="true" className="text-(color:--chatcn-fg) size-3.5" />
          Tersimpan. {answered} dari {total} bagian terisi
        </p>
        <dl className="border-(color:--chatcn-border) ms-1.5 flex flex-col gap-1.5 border-s ps-4">
          {questions.map((q) => (
            <div key={q.id} className="text-[0.8125rem]/[1.25rem] flex min-w-0 flex-col">
              <dt className="text-(color:--chatcn-fg-subtle)">{q.title}</dt>
              <dd className="text-(color:--chatcn-fg)">
                {describeAnswer(q, answers[q.id]) ?? (
                  <span className="text-(color:--chatcn-fg-subtle)">Dilewati</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    )
  }

  const stepClass = motion.animate
    ? cn(
        "ease-(--chatcn-ease-out) transition-[opacity,translate] duration-180",
        "starting:opacity-0 motion-reduce:starting:translate-x-0",
        motion.dir === 1
          ? "starting:translate-x-2 rtl:starting:-translate-x-2"
          : "starting:-translate-x-2 rtl:starting:translate-x-2",
      )
    : undefined

  return (
    <section
      ref={rootRef}
      aria-labelledby={headingId}
      data-slot="questionnaire"
      onFocus={() => {
        focusedInside.current = true
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          focusedInside.current = false
      }}
      onKeyDown={onKeyDown}
      className={cn(
        "rounded-(--chatcn-radius-lg) bg-(color:--chatcn-card) shadow-(--chatcn-shadow-sm) flex min-w-0 flex-col overflow-hidden",
        "text-[0.875rem]/[1.25rem] tracking-[-0.003em] text-(color:--chatcn-fg) forced-colors:outline-1 forced-colors:outline-solid",
        className,
      )}
      {...props}
    >
      <header className="flex min-h-11 items-center gap-3 ps-3.5 pe-2 pt-1">
        <CircleHelpIcon aria-hidden="true" className="text-(color:--chatcn-fg-subtle) size-4 shrink-0" />
        <h3 id={headingId} className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-muted) min-w-0 flex-1">
          <span className="block truncate">{title}</span>
        </h3>
        <nav aria-label="Bagian penilaian" className="flex items-center gap-2">
          <span className="text-[0.75rem]/[1rem] text-(color:--chatcn-fg-subtle) tabular-nums" aria-live="polite">
            {reviewing ? "Periksa" : `${step + 1} dari ${total}`}
          </span>
          <ol className="flex items-center gap-1">
            {questions.map((q, i) => {
              const done = isAnswered(q, answers[q.id]) || answers[q.id]?.skipped
              const current = i === step
              return (
                <li key={q.id}>
                  <button
                    type="button"
                    aria-label={`Bagian ${i + 1}${done ? ", sudah diisi" : ""}`}
                    aria-current={current ? "step" : undefined}
                    onClick={(event) => go(i, event.detail === 0)}
                    className="chatcn-focus rounded-(--chatcn-radius-xs) group/seg grid h-6 w-5 place-items-center"
                  >
                    <span
                      className={cn(
                        "block h-0.5 w-full rounded-full",
                        "ease-(--chatcn-ease-standard) transition-colors duration-150",
                        current
                          ? "bg-(color:--chatcn-accent)"
                          : done
                            ? "bg-(color:--chatcn-fg-subtle)"
                            : "bg-(color:--chatcn-alpha-500) group-hover/seg:bg-(color:--chatcn-fg-faint)",
                      )}
                    />
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
        {onDismiss ? (
          <Button size="xs" onClick={onDismiss} className="ms-1">
            Lewati semua
          </Button>
        ) : null}
      </header>

      <div ref={bodyRef} className="px-2 pb-2">
        {reviewing ? (
          <div key="review" className={cn("flex flex-col gap-3 px-1.5 pt-2", stepClass)}>
            <p className="text-[0.9375rem]/[1.5rem] tracking-[-0.006em] text-(color:--chatcn-fg) font-medium text-balance">
              Periksa dulu sebelum disimpan
            </p>
            <dl className="flex flex-col">
              {questions.map((q, i) => {
                const text = describeAnswer(q, answers[q.id])
                return (
                  <div
                    key={q.id}
                    className="border-(color:--chatcn-border)/70 flex min-w-0 items-start gap-3 border-t py-2.5 first:border-t-0"
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <dt className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-subtle)">{q.title}</dt>
                      <dd
                        className={cn(
                          "text-[0.875rem]/[1.25rem] tracking-[-0.003em]",
                          text ? "text-(color:--chatcn-fg)" : "text-(color:--chatcn-fg-subtle)",
                        )}
                      >
                        {text ?? "Dilewati"}
                      </dd>
                    </div>
                    <Button
                      size="xs"
                      onClick={(event) => go(i, event.detail === 0)}
                      aria-label={`Ubah jawaban: ${q.title}`}
                    >
                      Ubah
                    </Button>
                  </div>
                )
              })}
            </dl>
          </div>
        ) : question ? (
          <div key={question.id} className={cn("flex flex-col gap-3 pt-2", stepClass)}>
            <div className="flex flex-col gap-1 px-1.5">
              <p
                id={`${headingId}-q`}
                className="text-[0.9375rem]/[1.5rem] tracking-[-0.006em] text-(color:--chatcn-fg) font-medium text-balance"
              >
                {question.title}
              </p>
              {question.description ? (
                <p className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-muted) text-pretty">
                  {question.description}
                </p>
              ) : null}
            </div>

            {question.type === "text" ? (
              <div className="px-1.5">
                <textarea
                  aria-labelledby={`${headingId}-q`}
                  value={answer?.text ?? ""}
                  rows={3}
                  placeholder={question.placeholder ?? "Tulis di sini…"}
                  onChange={(event) =>
                    setAnswer(question.id, { text: event.target.value, skipped: false })
                  }
                  onKeyDown={(event) => {
                    // Enter goes on, Shift+Enter is a newline, and IME composition never sends.
                    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing)
                      return
                    event.preventDefault()
                    if (isAnswered(question, answer) || !question.required) go(step + 1, true)
                  }}
                  className={cn(
                    "rounded-(--chatcn-radius-md) bg-(color:--chatcn-inset) text-[0.875rem]/[1.25rem] tracking-[-0.003em] text-(color:--chatcn-fg) w-full resize-none px-3 py-2.5",
                    "placeholder:text-(color:--chatcn-fg-subtle) shadow-[inset_0_0_0_1px_var(--chatcn-alpha-300)] outline-none",
                    "focus-visible:shadow-[inset_0_0_0_1px_var(--chatcn-border-strong)]",
                    "field-sizing-content max-h-48 min-h-20",
                  )}
                />
              </div>
            ) : (
              // biome-ignore lint/a11y/useAriaPropsSupportedByRole: the role is group or radiogroup, both take a label
              <div
                role={question.type === "multi" ? "group" : "radiogroup"}
                aria-labelledby={`${headingId}-q`}
                className="flex flex-col gap-0.5"
              >
                {(question.options ?? []).map((option, i) => (
                  <OptionRow
                    key={option.id}
                    index={i}
                    tabbable={i === tabIndexFor(question, answer)}
                    label={option.label}
                    description={option.description}
                    multi={question.type === "multi"}
                    checked={answer?.choices?.includes(option.id) ?? false}
                    onToggle={() => toggle(question, option.id)}
                  />
                ))}
                {question.allowOther ? (
                  <OptionRow
                    index={question.options?.length ?? 0}
                    tabbable={(question.options?.length ?? 0) === tabIndexFor(question, answer)}
                    label="Lainnya"
                    multi={question.type === "multi"}
                    checked={answer?.choices?.includes(OTHER) ?? false}
                    onToggle={() => toggle(question, OTHER)}
                  >
                    {answer?.choices?.includes(OTHER) ? (
                      <div className="ps-11.5 pe-2.5 pb-2.5">
                        <input
                          data-slot="questionnaire-other"
                          value={answer?.other ?? ""}
                          aria-label="Jawaban lain"
                          placeholder={question.placeholder ?? "Tulis singkat saja…"}
                          onChange={(event) =>
                            setAnswer(question.id, { ...answer, other: event.target.value })
                          }
                          onKeyDown={(event) => {
                            if (event.key !== "Enter" || event.nativeEvent.isComposing) return
                            event.preventDefault()
                            if (isAnswered(question, answer)) go(step + 1, true)
                          }}
                          className={cn(
                            "rounded-(--chatcn-radius-sm) bg-(color:--chatcn-card) text-[0.875rem]/[1.25rem] tracking-[-0.003em] text-(color:--chatcn-fg) h-8 w-full px-2.5",
                            "placeholder:text-(color:--chatcn-fg-subtle) shadow-[inset_0_0_0_1px_var(--chatcn-alpha-400)] outline-none",
                            "focus-visible:shadow-[inset_0_0_0_1px_var(--chatcn-border-strong)]",
                          )}
                        />
                      </div>
                    ) : null}
                  </OptionRow>
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </div>

      <footer className="border-(color:--chatcn-border)/70 flex flex-wrap items-center gap-1.5 border-t py-2 ps-2 pe-2">
        {step > 0 ? (
          <Button size="sm" onClick={(event) => go(step - 1, event.detail === 0)}>
            <ArrowLeftIcon className="rtl:-scale-x-100" />
            Kembali
          </Button>
        ) : null}
        <span className="text-[0.75rem]/[1rem] text-(color:--chatcn-fg-subtle) ms-1.5 hidden items-center gap-1 sm:flex pointer-coarse:hidden">
          {!reviewing && question?.type !== "text" ? (
            <>
              <Kbd>1</Kbd>
              <span>sampai</span>
              <Kbd>{(question?.options?.length ?? 0) + (question?.allowOther ? 1 : 0)}</Kbd>
              <span>untuk memilih</span>
            </>
          ) : null}
        </span>
        <span className="flex-1" />
        {reviewing ? (
          <Button
            size="sm"
            variant="solid"
            disabled={questions.some((q) => q.required && !isAnswered(q, answers[q.id]))}
            onClick={() => onSubmit?.(answers)}
          >
            {submitLabel}
          </Button>
        ) : question ? (
          <>
            {!question.required ? (
              <Button
                size="sm"
                onClick={(event) => {
                  setAnswer(question.id, { skipped: true })
                  go(step + 1, event.detail === 0)
                }}
              >
                Lewati
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="solid"
              disabled={!isAnswered(question, answer)}
              onClick={(event) => go(step + 1, event.detail === 0)}
            >
              {step === total - 1 ? "Periksa" : "Lanjut"}
              <Kbd className="bg-(color:--chatcn-bg)/15 text-(color:--chatcn-bg)/80 -me-1 shadow-none pointer-coarse:hidden">
                ↵
              </Kbd>
            </Button>
          </>
        ) : null}
      </footer>
    </section>
  )
}

export default Questionnaire
