# AI Skills (установлены из Google Drive «AI Coding Skills»)

Установленные Skills для работы агента над проектом PhysLab life / PHYSICA.
Источник: Google Drive папка `AI Coding Skills` (INDEX.md, manifest.json) + исходные GitHub-репозитории.
Полная библиотека (56 Skills) осталась в Drive — при необходимости недостающие докачиваются оттуда.

## Правила (сокращённо из CORE_INSTRUCTIONS.md)
1. Перед задачей выбирать только относящиеся к ней Skills (1 основной + необходимые дополнительные).
2. Читать `SKILL.md` выбранного Skill, дополнительные `references/`, `scripts/` — по мере необходимости.
3. Не дублировать Skills с одной функцией; учитывать зависимости.
4. Не редактировать оригинальные SKILL.md без разрешения.

## Установлено (18 Skills)

### 00
- `CORE_INSTRUCTIONS.md` — общие правила работы с библиотекой Skills.

### 01_CONTEXT
| Skill | Назначение |
|---|---|
| `explore` | Разведка незнакомого кода через read-only подзадачи, таблица ключевых файлов |
| `domain-modeling` | Глоссарий (GLOSSARY.md) и ADR — фиксация терминологии предметной области |

### 02_DEVELOPMENT
| Skill | Назначение |
|---|---|
| `implement` | Реализация по спеке/тикетам + связка tdd → code-review |
| `codebase-design` | «Deep modules»: язык модуль/интерфейс/шов/адаптер, проектирование |

### 03_TESTING
| Skill | Назначение |
|---|---|
| `tdd` | Red→green цикл, качество тестов, анти-паттерны |

### 04_REVIEW
| Skill | Назначение |
|---|---|
| `code-review` | Двухосевой ревью (Standards + Spec), базовый набор запахов Фаулера |

### 05_SPECIALIZED
| Skill | Назначение | Источник |
|---|---|---|
| `design` | Бренд, токены, логотипы, CIP, слайды, баннеры, иконки, соцфото | nextlevelbuilder/ui-ux-pro-max-skill |
| `design-system` | Токены (primitive→semantic→component), CSS-переменные, спеки компонентов | там же |
| `ui-styling` | Tailwind + shadcn/ui, стилизация интерфейсов | там же |
| `ui-ux-pro-max` | Максимальный UX/UI-набор: стеки, палитры, паттерны | там же |
| `brand` | Айдентика, голос бренда, гайдлайны | там же |
| `banner-design` | Баннеры 22 стилей (social/ads/web/print) | там же |
| `slides` | HTML-презентации | там же |
| `frontend-design` | **Главный taste-скилл**: эстетическое направление, анти-ИИ-рассказы, типографика | anthropics/skills (official) |
| `web-design-guidelines` | Аудит перед публикацией: 100 правил Vercel Web Interface Guidelines | vercel-labs/agent-skills |
| `taste-skill` | Анти-slop движок стиля: дисперсия/плотность/движение, гайды по layout и craft | Leonxlnx/taste-skill (★120k+) |
| `3d-website-architect` | Премиум 3D-сайты: Three.js, R3F, GSAP, 13-шаговый процесс | deveshpunjabi/3d-website-skill |
| `scaffold-3d-site` | Каркас 3D-сайта | skinnye/3d-web-pack |
| `scroll-3d-scene` | 3D-сцены на скролле | там же |
| `optimize-3d-assets` | Оптимизация 3D-ассетов (perf) | там же |
| `add-postprocessing` | Пост-обработка (bloom и пр.) | там же |

## Когда что применять в этом проекте
- **Дизайн/оформление платформы** → сначала `frontend-design` (направление и анти-ИИ-правила),
  затем `taste-skill` (движок стиля) + `ui-ux-pro-max` (данные: палитры/пары шрифтов),
  перед публикацией — `web-design-guidelines` (аудит). Дополнительно: `design-system`, `ui-styling`, `brand`
- **3D в рабочем пространстве ученика** → `3d-website-architect`, `scaffold-3d-site`, `scroll-3d-scene`, `add-postprocessing`, `optimize-3d-assets`
- **Проектирование API/схемы/разделов** → `domain-modeling`, `codebase-design`
- **Реализация фич** → `implement` + `tdd`, затем `code-review`
- **Ориентация в кодовой базе** → `explore`
