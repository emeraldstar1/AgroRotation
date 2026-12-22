import { useEffect, useState, useRef } from "react";
import type { FormEvent, ReactNode } from "react";
import type { Crop, Data, Field, Kind, Planting } from "./types";
import { loadData, save, remove, getSuggestions } from "./api";
import type { Suggestion } from "./api";

const nav = [
  { id: "home", label: "Обзор", icon: "◫" },
  { id: "fields", label: "Поля", icon: "▤" },
  { id: "crops", label: "Культуры", icon: "♧" },
  { id: "plan", label: "Севооборот", icon: "▦" },
  { id: "report", label: "Отчёты", icon: "▥" },
] as const;
type Page = (typeof nav)[number]["id"];
type Editor = { kind: Kind; id?: number; initial: Record<string, string> };
const nf = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const fmt = (n: number) => nf.format(n);
const yearNow = new Date().getFullYear();
function pageFromHash(): Page {
  const key = location.hash.slice(1);
  return nav.some((n) => n.id === key) ? (key as Page) : "home";
}
function title(page: Page) {
  return {
    home: "Обзор хозяйства",
    fields: "Реестр полей",
    crops: "Справочник культур",
    plan: "План севооборота",
    report: "Отчёт по сезону",
  }[page];
}
function Pill({ crop }: { crop: Crop }) {
  return (
    <span className="crop-pill">
      <i style={{ background: crop.color }} />
      {crop.name}
    </span>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
function Stat({
  name,
  value,
  detail,
}: {
  name: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="stat">
      <span>{name}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromHash),
    [year, setYear] = useState(yearNow),
    [data, setData] = useState<Data | null>(null);
  const [search, setSearch] = useState(""),
    [onlyWarnings, setOnlyWarnings] = useState(false),
    [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0);
  useEffect(() => {
    const fn = () => {
      setPage(pageFromHash());
      setSearch("");
      setOnlyWarnings(false);
    };
    window.addEventListener("hashchange", fn);
    return () => window.removeEventListener("hashchange", fn);
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    loadData(year)
      .then((d) => {
        if (active) setData(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [year, reload]);
  useEffect(() => {
    if (notice) {
      const id = window.setTimeout(() => setNotice(""), 3500);
      return () => clearTimeout(id);
    }
  }, [notice]);
  function navigate(p: Page) {
    location.hash = p;
    setPage(p);
    setSearch("");
    setOnlyWarnings(false);
  }
  function openField(f?: Field) {
    setEditor({
      kind: "fields",
      id: f?.id,
      initial: {
        name: f?.name || "",
        area: f ? String(f.area) : "",
        soil: f?.soil || "",
        notes: f?.notes || "",
      },
    });
  }
  function openCrop(c?: Crop) {
    setEditor({
      kind: "crops",
      id: c?.id,
      initial: {
        name: c?.name || "",
        family: c?.family || "",
        gap: String(c?.gap || 3),
        color: c?.color || "#52764d",
      },
    });
  }
  function openPlanting(p?: Planting, f?: Field, y = year) {
    setEditor({
      kind: "plantings",
      id: p?.id,
      initial: {
        field: String(p?.field || f?.id || data?.fields[0]?.id || ""),
        crop: String(p?.crop || data?.crops[0]?.id || ""),
        year: String(p?.year || y),
        status: p?.status || "planned",
        notes: p?.notes || "",
      },
    });
  }
  async function deleteItem(kind: Kind, id: number) {
    if (!window.confirm("Удалить эту запись?")) return;
    try {
      await remove(kind, id);
      setNotice("Запись удалена");
      setReload((x) => x + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const sub = {
    home: "Состояние посевов, площади и контроль правил.",
    fields: "Площадь, почва и сведения о каждом участке.",
    crops: "Группы культур и редактируемые интервалы возврата.",
    plan: "Распределение культур по полям и годам.",
    report: "Структура посевов и выгрузка данных в CSV.",
  }[page];
  const d = data;
  const tableFields =
    d?.fields.filter((f) =>
      (f.name + " " + f.soil)
        .toLocaleLowerCase("ru")
        .includes(search.toLocaleLowerCase("ru")),
    ) || [];
  const tableCrops =
    d?.crops.filter((c) =>
      (c.name + " " + c.family)
        .toLocaleLowerCase("ru")
        .includes(search.toLocaleLowerCase("ru")),
    ) || [];
  const selected = d?.plantings.filter((p) => p.year === year) || [];
  const problemRows = selected.filter((p) => p.warnings.length);
  const crop = (id: number) => d!.crops.find((c) => c.id === id)!;
  const field = (id: number) => d!.fields.find((f) => f.id === id)!;
  const years = Array.from(
    { length: 5 },
    (_, i) => Math.min(2096, Math.max(2000, year - 2)) + i,
  );
  const viewRows = tableFields.filter(
    (f) =>
      !onlyWarnings ||
      selected.some((p) => p.field === f.id && p.warnings.length),
  );
  function warningsPanel() {
    return (
      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>Проверка севооборота</h2>
            <p>Предупреждения по выбранному сезону.</p>
          </div>
          <span className={problemRows.length ? "badge badge--warn" : "badge"}>
            {problemRows.length
              ? problemRows.length + " полей"
              : "Нет нарушений"}
          </span>
        </div>
        {problemRows.length ? (
          problemRows.map((p) => (
            <article className="warning" key={p.id}>
              <div>
                <strong>
                  {field(p.field).name} · {crop(p.crop).name}
                </strong>
                {p.warnings.map((w) => (
                  <p key={w}>{w}</p>
                ))}
              </div>
              <button
                className="button button--small button--secondary"
                onClick={() => openPlanting(p)}
              >
                Изменить
              </button>
            </article>
          ))
        ) : (
          <Empty>
            По заданным правилам предупреждений нет. Отсутствие данных за
            предыдущие годы не означает, что цикл проверен полностью.
          </Empty>
        )}
      </section>
    );
  }
  function distribution() {
    const s = d!.summary;
    return (
      <section className="panel">
        <div className="panel__head">
          <div>
            <h2>Структура посевной площади</h2>
            <p>Культуры и свободные площади · {year}</p>
          </div>
          <span className="badge">{fmt(s.assigned_area)} га</span>
        </div>
        {s.total_area > 0 ? (
          <>
            <div className="distribution" aria-label="Распределение площади">
              {s.distribution.map((x) => (
                <span
                  key={x.id}
                  style={{
                    width: (100 * x.area) / s.total_area + "%",
                    background: x.color,
                  }}
                  title={x.name + " " + fmt(x.area) + " га"}
                />
              ))}
              <span
                style={{
                  width: (100 * s.free_area) / s.total_area + "%",
                  background: "#dedfd6",
                }}
              />
            </div>
            <div className="legend">
              {[
                ...s.distribution,
                {
                  id: 0,
                  name: "Не назначено",
                  area: s.free_area,
                  color: "#dedfd6",
                },
              ].map((x) => (
                <div key={x.id}>
                  <span>
                    <i style={{ background: x.color }} />
                    {x.name}
                  </span>
                  <b>{fmt(x.area)} га</b>
                  <small>{fmt((x.area / s.total_area) * 100)}%</small>
                </div>
              ))}
            </div>
          </>
        ) : (
          <Empty>Добавьте поля, чтобы увидеть распределение.</Empty>
        )}
      </section>
    );
  }
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark">
            <svg
              width="26"
              height="26"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 24C7 12 16 6 27 5c0 11-7 20-19 20M6 27l14-14M10 19l0-7M15 16l8 0"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <b>АгроСевооборот</b>
            <small>Полевой планировщик</small>
          </div>
        </div>
        <div className="sidebar__label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav>
          {nav.map((n) => (
            <a
              href={"#" + n.id}
              className={
                page === n.id ? "nav__link nav__link--active" : "nav__link"
              }
              key={n.id}
              aria-current={page === n.id ? "page" : undefined}
            >
              <span aria-hidden="true">{n.icon}</span>
              {n.label}
            </a>
          ))}
        </nav>
        <div className="sidebar__bottom">
          <span className="status-dot" />
          Локальный сервис
          <br />
          <small>Учебный проект · АПК</small>
        </div>
      </aside>
      <main className="main">
        <header className="top">
          <div>
            <span className="eyebrow">
              ПЛАНИРОВАНИЕ СЕЛЬСКОХОЗЯЙСТВЕННЫХ РАБОТ
            </span>
            <h1>{title(page)}</h1>
            <p>{sub}</p>
          </div>
          <div className="year">
            <label htmlFor="year">Сезон</label>
            <button
              aria-label="Предыдущий год"
              onClick={() => setYear((y) => Math.max(2000, y - 1))}
              disabled={year <= 2000}
            >
              ‹
            </button>
            <select
              id="year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {Array.from({ length: 101 }, (_, i) => 2000 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              aria-label="Следующий год"
              onClick={() => setYear((y) => Math.min(2100, y + 1))}
              disabled={year >= 2100}
            >
              ›
            </button>
          </div>
        </header>
        {notice && (
          <div className="toast" role="status">
            {notice}
          </div>
        )}
        {error && (
          <div className="alert" role="alert">
            {error}
            <button
              onClick={() => {
                setError("");
                setReload((x) => x + 1);
              }}
            >
              Повторить
            </button>
          </div>
        )}
        {loading && (
          <div role="status" className="loading">
            Загрузка данных…
          </div>
        )}
        {!loading && d && (
          <div className="content" key={page}>
            {page === "home" && (
              <>
                <section className="hero">
                  <div>
                    <span className="hero__tag">СЕЗОН {year}</span>
                    <h2>
                      Планируйте посевы
                      <br />
                      на несколько лет вперёд
                    </h2>
                    <p>
                      Учитывайте историю полей и контролируйте чередование
                      культур в одном месте.
                    </p>
                    <button className="button" onClick={() => navigate("plan")}>
                      Открыть план <span aria-hidden="true">→</span>
                    </button>
                  </div>
                  <div className="hero__graphic" aria-hidden="true">
                    <div />
                    <div />
                    <div />
                    <div />
                    <div />
                    <div />
                    <div />
                    <div />
                  </div>
                </section>
                <div className="stats">
                  <Stat
                    name="Общая площадь"
                    value={fmt(d.summary.total_area) + " га"}
                    detail={d.summary.field_count + " полей в реестре"}
                  />
                  <Stat
                    name="Распределено"
                    value={fmt(d.summary.assigned_area) + " га"}
                    detail={d.summary.assigned_count + " полей в плане"}
                  />
                  <Stat
                    name="Свободно"
                    value={fmt(d.summary.free_area) + " га"}
                    detail="Без назначения в сезоне"
                  />
                  <Stat
                    name="Предупреждения"
                    value={String(d.summary.warning_count)}
                    detail="Поля, требующие внимания"
                  />
                </div>
                <div className="columns">
                  {distribution()}
                  {warningsPanel()}
                </div>
                <section className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>Посевы этого сезона</h2>
                      <p>Последние назначения в выбранном году</p>
                    </div>
                    <button
                      className="button button--secondary"
                      onClick={() => navigate("plan")}
                    >
                      Весь план
                    </button>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Поле</th>
                          <th>Культура</th>
                          <th>Площадь</th>
                          <th>Статус</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selected.map((p) => (
                          <tr key={p.id}>
                            <td>{field(p.field).name}</td>
                            <td>
                              <Pill crop={crop(p.crop)} />
                            </td>
                            <td>{fmt(field(p.field).area)} га</td>
                            <td>
                              <span className="badge">
                                {p.status === "actual" ? "Факт" : "План"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!selected.length && (
                    <Empty>В этом сезоне пока нет назначений.</Empty>
                  )}
                </section>
              </>
            )}
            {(page === "fields" || page === "crops") && (
              <section className="panel">
                <div className="panel__head">
                  <div>
                    <h2>{page === "fields" ? "Все поля" : "Все культуры"}</h2>
                    <p>
                      Всего записей:{" "}
                      {page === "fields" ? d.fields.length : d.crops.length}
                    </p>
                  </div>
                  <button
                    className="button"
                    onClick={() =>
                      page === "fields" ? openField() : openCrop()
                    }
                  >
                    +{" "}
                    {page === "fields" ? "Добавить поле" : "Добавить культуру"}
                  </button>
                </div>
                <input
                  className="search"
                  aria-label="Поиск"
                  placeholder="Поиск по названию…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <div className="table-wrap">
                  {page === "fields" ? (
                    <table>
                      <thead>
                        <tr>
                          <th>Поле</th>
                          <th>Площадь, га</th>
                          <th>Тип почвы</th>
                          <th>Примечание</th>
                          <th>Действия</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableFields.map((f) => (
                          <tr key={f.id}>
                            <td>
                              <b>{f.name}</b>
                            </td>
                            <td>{fmt(f.area)}</td>
                            <td>{f.soil || "–"}</td>
                            <td>{f.notes || "–"}</td>
                            <td>
                              <div className="actions">
                                <button onClick={() => openField(f)}>
                                  Изменить
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => deleteItem("fields", f.id)}
                                >
                                  Удалить
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th>Культура</th>
                          <th>Группа</th>
                          <th>Интервал возврата, лет</th>
                          <th>Действия</th>
                        </tr>
                      </thead>
                      <tbody>
                        {tableCrops.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <Pill crop={c} />
                            </td>
                            <td>{c.family}</td>
                            <td>{c.gap}</td>
                            <td>
                              <div className="actions">
                                <button onClick={() => openCrop(c)}>
                                  Изменить
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => deleteItem("crops", c.id)}
                                >
                                  Удалить
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                {!(page === "fields"
                  ? tableFields.length
                  : tableCrops.length) && <Empty>Записи не найдены.</Empty>}
                {page === "crops" && (
                  <p className="hint">
                    Интервал – минимальная разница между годами выращивания той
                    же культуры. Значения задаются пользователем; это учебные
                    настройки, не агрономические нормы.
                  </p>
                )}
              </section>
            )}
            {page === "plan" && (
              <>
                <section className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>
                        Матрица посевов · {years[0]}–{years[4]}
                      </h2>
                      <p>
                        Нажмите на ячейку, чтобы добавить или изменить культуру.
                      </p>
                    </div>
                    <button
                      className="button"
                      onClick={() => openPlanting()}
                      disabled={!d.fields.length || !d.crops.length}
                    >
                      + Назначить культуру
                    </button>
                  </div>
                  <div className="toolbar">
                    <input
                      className="search"
                      aria-label="Поиск поля"
                      placeholder="Поиск поля…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={onlyWarnings}
                        onChange={(e) => setOnlyWarnings(e.target.checked)}
                      />{" "}
                      Только с предупреждениями сезона
                    </label>
                  </div>
                  {!d.crops.length && (
                    <p className="hint">
                      Сначала добавьте культуры в справочник.
                    </p>
                  )}
                  <div className="table-wrap">
                    <table className="matrix">
                      <thead>
                        <tr>
                          <th>Поле / площадь</th>
                          {years.map((y) => (
                            <th
                              key={y}
                              className={y === year ? "selected-year" : ""}
                            >
                              {y}
                              {y === year ? " •" : ""}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {viewRows.map((f) => (
                          <tr key={f.id}>
                            <th>
                              {f.name}
                              <small>{fmt(f.area)} га</small>
                            </th>
                            {years.map((y) => {
                              const p = d.plantings.find(
                                (x) => x.field === f.id && x.year === y,
                              );
                              return (
                                <td
                                  key={y}
                                  className={y === year ? "selected-year" : ""}
                                >
                                  <button
                                    className={
                                      "cell " +
                                      (p?.warnings.length ? "cell--warn" : "")
                                    }
                                    style={
                                      p
                                        ? {
                                            borderLeftColor: crop(p.crop).color,
                                          }
                                        : undefined
                                    }
                                    disabled={!d.crops.length}
                                    onClick={() => openPlanting(p, f, y)}
                                    aria-label={
                                      f.name +
                                      ", " +
                                      y +
                                      ": " +
                                      (p
                                        ? crop(p.crop).name
                                        : "назначить культуру")
                                    }
                                  >
                                    {p ? (
                                      <>
                                        <b>{crop(p.crop).name}</b>
                                        <small>
                                          {p.status === "actual"
                                            ? "Факт"
                                            : "План"}
                                          {p.warnings.length ? " · ⚠" : ""}
                                        </small>
                                      </>
                                    ) : (
                                      <span>+ Назначить</span>
                                    )}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!viewRows.length && (
                    <Empty>Нет полей для отображения.</Empty>
                  )}
                  <p className="hint">
                    Система предупреждает о слишком раннем возврате культуры и
                    повторе группы в соседних годах. Предупреждение не блокирует
                    сохранение плана.
                  </p>
                </section>
                {warningsPanel()}
              </>
            )}
            {page === "report" && (
              <>
                <div className="stats">
                  <Stat
                    name="Площадь хозяйства"
                    value={fmt(d.summary.total_area) + " га"}
                    detail="Все зарегистрированные поля"
                  />
                  <Stat
                    name="План и факт"
                    value={fmt(d.summary.assigned_area) + " га"}
                    detail="Назначения за сезон"
                  />
                  <Stat
                    name="Фактически"
                    value={fmt(d.summary.actual_area) + " га"}
                    detail="Отмечено как факт"
                  />
                  <Stat
                    name="Свободная площадь"
                    value={fmt(d.summary.free_area) + " га"}
                    detail="Не назначено"
                  />
                </div>
                {distribution()}
                <section className="panel">
                  <div className="panel__head">
                    <div>
                      <h2>Отчёт по полям</h2>
                      <p>Выгрузка включает также свободные поля.</p>
                    </div>
                    <a
                      className="button"
                      href={"/api/report.csv?year=" + year}
                      download
                    >
                      ↓ Скачать CSV
                    </a>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Поле</th>
                          <th>Площадь</th>
                          <th>Культура</th>
                          <th>Статус</th>
                          <th>Проверка</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.fields.map((f) => {
                          const p = selected.find((p) => p.field === f.id);
                          return (
                            <tr key={f.id}>
                              <td>{f.name}</td>
                              <td>{fmt(f.area)} га</td>
                              <td>{p ? <Pill crop={crop(p.crop)} /> : "–"}</td>
                              <td>
                                {p
                                  ? p.status === "actual"
                                    ? "Факт"
                                    : "План"
                                  : "Не назначено"}
                              </td>
                              <td>
                                {p ? (
                                  p.warnings.length ? (
                                    <span className="badge badge--warn">
                                      ⚠ {p.warnings.length}
                                    </span>
                                  ) : (
                                    "Без предупреждений"
                                  )
                                ) : (
                                  "–"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {!d.fields.length && <Empty>Добавьте поля для отчёта.</Empty>}
                </section>
                {warningsPanel()}
              </>
            )}
          </div>
        )}
        <footer>
          АгроСевооборот · Учебный веб-сервис планирования посевов
        </footer>
      </main>
      {editor && d && (
        <EditorDialog
          key={editor.kind + ":" + (editor.id || "new")}
          editor={editor}
          data={d}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            setNotice("Изменения сохранены");
            setReload((x) => x + 1);
          }}
          onDeleted={() => {
            setEditor(null);
            setNotice("Запись удалена");
            setReload((x) => x + 1);
          }}
        />
      )}
    </div>
  );
}
function EditorDialog({
  editor,
  data,
  onClose,
  onSaved,
  onDeleted,
}: {
  editor: Editor;
  data: Data;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState(editor.initial),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<Suggestion[]>([]);
  useEffect(() => {
    let active = true;
    setOptions([]);
    if (
      editor.kind === "plantings" &&
      values.field &&
      Number(values.year) >= 2000 &&
      Number(values.year) <= 2100
    ) {
      getSuggestions(values.field, values.year)
        .then((r) => {
          if (active) setOptions(r.options);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [editor.kind, values.field, values.year]);
  const suggested = options.filter((x) => x.warnings.length === 0);
  const chosen = options.find((x) => x.crop_id === Number(values.crop));

  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function change(k: string, v: string) {
    setValues((prev) => ({ ...prev, [k]: v }));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await save(editor.kind, values, editor.id);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function del() {
    if (!editor.id || !window.confirm("Удалить назначение?")) return;
    setBusy(true);
    try {
      await remove(editor.kind, editor.id);
      onDeleted();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const fieldInput = (
    key: string,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <label>
      {label}
      <input
        value={values[key] ?? ""}
        onChange={(e) => change(key, e.target.value)}
        {...props}
      />
    </label>
  );
  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit}>
        <div className="dialog__head">
          <h2>
            {editor.id ? "Редактирование" : "Новая запись"}:{" "}
            {
              { fields: "поле", crops: "культура", plantings: "посев" }[
                editor.kind
              ]
            }
          </h2>
          <button
            type="button"
            className="close"
            aria-label="Закрыть"
            onClick={onClose}
            disabled={busy}
          >
            ×
          </button>
        </div>
        {editor.kind === "fields" && (
          <>
            {fieldInput("name", "Название поля", {
              required: true,
              maxLength: 80,
              autoFocus: true,
            })}
            {fieldInput("area", "Площадь, га", {
              required: true,
              type: "number",
              min: 0.01,
              max: 9999999.99,
              step: 0.01,
            })}
            {fieldInput("soil", "Тип почвы", { maxLength: 80 })}
          </>
        )}
        {editor.kind === "crops" && (
          <>
            {fieldInput("name", "Название культуры", {
              required: true,
              maxLength: 80,
              autoFocus: true,
            })}
            {fieldInput("family", "Группа культур", {
              required: true,
              maxLength: 80,
            })}
            {fieldInput("gap", "Минимальный интервал возврата, лет", {
              required: true,
              type: "number",
              min: 1,
              max: 10,
            })}
            {fieldInput("color", "Цвет в плане", {
              type: "color",
              required: true,
            })}
          </>
        )}
        {editor.kind === "plantings" && (
          <>
            <label>
              Поле
              <select
                required
                value={values.field}
                onChange={(e) => change("field", e.target.value)}
              >
                {data.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({fmt(f.area)} га)
                  </option>
                ))}
              </select>
            </label>
            <label>
              Культура
              <select
                required
                value={values.crop}
                onChange={(e) => change("crop", e.target.value)}
              >
                {data.crops.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            {fieldInput("year", "Год", {
              required: true,
              type: "number",
              min: 2000,
              max: 2100,
            })}
            <label>
              Статус
              <select
                value={values.status}
                onChange={(e) => change("status", e.target.value)}
              >
                <option value="planned">План</option>
                <option value="actual">Факт</option>
              </select>
            </label>
          </>
        )}
        {editor.kind === "plantings" && options.length > 0 && (
          <div className="suggestions">
            <strong>Подбор культуры по заданным правилам</strong>
            <p>
              {suggested.length
                ? "Без предупреждений по известным записям:"
                : "Нет вариантов без предупреждений."}
            </p>
            <div className="suggestions__choices">
              {suggested.slice(0, 4).map((x) => (
                <button
                  type="button"
                  className={
                    Number(values.crop) === x.crop_id
                      ? "suggestion suggestion--selected"
                      : "suggestion"
                  }
                  onClick={() => change("crop", String(x.crop_id))}
                  key={x.crop_id}
                >
                  {x.name}
                </button>
              ))}
            </div>
            {chosen?.warnings.map((w) => (
              <p className="suggestions__warning" key={w}>
                ⚠ {w}
              </p>
            ))}
            <small>
              Ориентир по истории и плану, не агрономическое заключение.
            </small>
          </div>
        )}
        {editor.kind !== "crops" && (
          <label>
            Примечание
            <textarea
              maxLength={300}
              value={values.notes}
              onChange={(e) => change("notes", e.target.value)}
            />
          </label>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div className="dialog__actions">
          {editor.kind === "plantings" && editor.id && (
            <button
              type="button"
              className="button button--danger"
              disabled={busy}
              onClick={del}
            >
              Удалить
            </button>
          )}
          <button
            type="button"
            className="button button--secondary"
            disabled={busy}
            onClick={onClose}
          >
            Отмена
          </button>
          <button className="button" disabled={busy}>
            {busy ? "Сохранение…" : "Сохранить"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
