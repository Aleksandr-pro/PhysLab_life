# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Lab_platform
**Generated:** 2026-12-20 14:33:25
**Category:** Educational App

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#4F46E5` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Secondary | `#818CF8` | `--color-secondary` |
| On Secondary | `#0F172A` | `--color-on-secondary` |
| Accent/CTA | `#EA580C` | `--color-accent` |
| On Accent/CTA | `#000000` | `--color-on-accent` |
| Background | `#EEF2FF` | `--color-background` |
| Foreground | `#1E1B4B` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#1E1B4B` | `--color-card-foreground` |
| Muted | `#EBEEF8` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#C7D2FE` | `--color-border` |
| Destructive | `#DC2626` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Ring | `#4F46E5` | `--color-ring` |

**Color Notes:** Playful indigo + energetic orange [Accent adjusted from #F97316]

### Typography

- **Heading Font:** Baloo 2
- **Body Font:** Comic Neue
- **Mood:** kids, education, playful, friendly, colorful, learning
- **Google Fonts:** [Baloo 2 + Comic Neue](https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;500;600;700&family=Comic+Neue:wght@300;400;700&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;500;600;700&family=Comic+Neue:wght@300;400;700&display=swap');
```

### Spacing Variables

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #EA580C;
  color: #000000;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #4F46E5;
  border: 2px solid #4F46E5;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #EEF2FF;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-md);
  transition: all 200ms ease;
  cursor: pointer;
}

.card:hover {
  box-shadow: var(--shadow-lg);
  transform: translateY(-2px);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #4F46E5;
  outline: none;
  box-shadow: 0 0 0 3px #4F46E520;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Claymorphism

**Keywords:** Soft 3D, chunky, playful, toy-like, bubbly, thick borders (3-4px), double shadows, rounded (16-24px)

**Best For:** Educational apps, children's apps, SaaS platforms, creative tools, fun-focused, onboarding, casual games

**Key Effects:** Inner+outer shadows (subtle, no hard lines), soft press (200ms ease-out), fluffy elements, smooth transitions

### Page Pattern

**Pattern Name:** Feature-Rich Showcase

- **Conversion Strategy:** Clear feature hierarchy. One key message per card. Strong CTA repetition.
- **CTA Placement:** Hero (sticky) + After features + Bottom
- **Section Order:** Hero (value prop) > Feature grid/cards (4-6) > Use cases or benefits > Social proof or logos > CTA

---

## Anti-Patterns (Do NOT Use)

- ❌ Dark modes
- ❌ Complex jargon

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile

---

## Решения проекта (overrides от агента, 2026-12-20)

- **Шрифты**: вместо пары Nunito + Comic Neue (слишком детская) и Nunito + DM Sans
  (нет кириллицы) — **Nunito Variable (заголовки, 800–900) + Manrope Variable (текст)**,
  оба с кириллицей, self-hosted через `@fontsource-variable/*` (без Google Fonts в рантайме).
- **Палитра**: индиго `#4F46E5` (primary) + оранжевый `#EA580C` (акцент/CTA),
  фон `#EEF2FF`, текст `#1E1B4B`, границы `#C7D2FE` — из `--design-system`-вывода.
- **Legacy-имена токенов**: `--blue` = индиго, `--cyan` = оранжевый акцент
  (все страницы используют эти имена; значения перенаправлены в globals.css).
- **Компоненты**: claymorphism — карточки radius 22px, двойная тень (`--clay-card`),
  chunky-кнопки со смещённой тенью 4px и soft-press 180ms, чипы с 2px-границей.
- **3D-сцены**: жидкость в лаборатории остаётся циановой `#06B6D4` (физический материал),
  кольца/акценты переведены на бренд-цвета.


## Решения v4 — «тихий» интерфейс (Linear/Geist-уровень)
- **Границы**: `--border: rgba(30,27,75,.10)` — структура видна, обводки не орут. Сплошной `#C7D2FE` убран из глобальной рамки (остался только в тонированных чипах как `rgba(79,70,229,.22)`).
- **Фон**: `#F6F7FC` (нейтральнее лаванды), surface2 `#EFF1F8`.
- **Шкала типографики**: h1 `clamp(20,2.6vw,25)`, h2 `clamp(17,2vw,20)`, h3 `15–16`; tracking h1 −0.02em. У всех h1/h2/h3 инлайн-размеры удалены — размер решает только CSS (герой лендинга — единственное исключение, его кегль осознанный).
- **Отступы**: карточки всегда `padding:16` (был разнобой 14/16/18/20/22); секции лендинга 32px по вертикали (герой 48/32).
- **Контролы**: кнопки min-height36 (моб. 40), инпуты 8/12, чипы 3/8.
- **Радиусы — только {2,4,6}** (2 — прогресс, 4 — чипы/табы, 6 — всё остальное); круги — только аватары/точки (999).
- **Тени**: одна `0 1px 2px rgba(23,21,46,.05)`; hover поднимает до `0 4px 14px`.
- **Микродетали**: тонкие скроллбары, hover строк таблиц, `tabular-nums` в цифрах, единый переход 150ms, hover ссылок в хедере/футере.
- **Плотность меню**: сайдбар padding16, пункты 9/12; топбар 10/16; липкий прогресс `top:72px` (не перекрывает топбар).
- Проверяется: `npm run qa` (радиусы, границы, отсутствие инлайн-размеров h2/h3).
