"use client";
import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  ChevronDown,
  Layers3,
  X,
  Trash2,
  GitBranch,
  Check,
  LocateFixed,
  ChevronLeft,
  ChevronRight,
  ChartNoAxesColumn,
  Flower2,
} from "lucide-react";
import Forest, { Mark, tones } from "./forest";
import { Task, demo } from "./engine";
const cats = ["Работа", "Дом", "Творчество", "Личное", "Покупки"],
  statuses = ["Активные", "Выполненные", "Важные", "Неясные"];
function Sprite({ bot = false }) {
  const grid = bot
    ? [
        "        aa       ",
        "        aa       ",
        "        b        ",
        "    ccccccccc    ",
        "   cwwwwwwwwwc   ",
        "  cwbbbbbbbbbwc  ",
        " acbbaaabbbaabbca ",
        " acbbaaabbbaabbca ",
        " acbbbbbbbbbbbca ",
        "  ccbbbbbbbbbcc  ",
        "    ccccccccc    ",
        "       bbb       ",
        "  cc  cwwwwc  cc ",
        "  wc cwwaawwc cw ",
        "  cc  cwwwwc  cc ",
        "       cccc      ",
        "       aaaa      ",
        "        aa       ",
      ]
    : [
        "       aa       ",
        "     aaaaaa     ",
        "   aaaaawaaaa   ",
        "  aaawaaaaawaa  ",
        " aaaaaaaawaaaaa ",
        " aawaaabbaaawaa ",
        "aaaaabbaabbaaaaa",
        "aaabaaabb aaabaa",
        "   bb  aa  bb   ",
        "    aabaaaab    ",
        "      baab      ",
        "       aa       ",
        "       aa       ",
        "     aaaaaa     ",
        "   aaa aa aaa   ",
        "  aa   aa   aa  ",
      ];
  return (
    <svg
      className={bot ? "bot" : "logo"}
      viewBox={`0 0 ${bot ? 18 : 16} ${grid.length}`}
      shapeRendering="crispEdges"
    >
      {grid.map((row, y) =>
        Array.from(row).map((c, x) =>
          c === " " ? null : (
            <rect
              key={x}
              x={x}
              y={y}
              width={1}
              height={1}
              fill={
                c === "a"
                  ? "#3cffe3"
                  : c === "b"
                    ? bot
                      ? "#09203c"
                      : "#0e8899"
                    : c === "w"
                      ? "#d4ffff"
                      : "#64abd1"
              }
            />
          ),
        ),
      )}
    </svg>
  );
}
export default function Home() {
  const [tasks, setTasks] = useState(demo),
    [colors, setColors] = useState([
      "#49b5ff",
      "#ffc36d",
      "#b493ff",
      "#ff88b6",
      "#61eca8",
    ]),
    [filter, setFilter] = useState(-1),
    [panel, open] = useState(""),
    [q, query] = useState(""),
    [focus, select] = useState({ id: "" }),
    [draft, edit] = useState<Task | null>(null),
    [confirm, ask] = useState(false),
    [ready, load] = useState(false),
    [error, fail] = useState("");
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    fetch("/api/tree")
  .then((r) => {
    if (!r.ok) throw new Error("Не удалось загрузить дерево");
    return r.json() as Promise<{ tasks: Task[]; colors: string[] }>;
  })
  .then((data) => {
    setTasks(data.tasks);
    setColors(data.colors);
    load(true);
  })
      .catch(() => fail("Не удалось загрузить дерево. Обновите страницу."));
  }, []);
  function save(next: Task[], palette = colors) {
    setTasks(next);
    setColors(palette);
    queue.current = queue.current.then(async () => {
      try {
        const r = await fetch("/api/tree", {
          method: "PUT",
          body: JSON.stringify({ tasks: next, colors: palette }),
        });
        if (!r.ok) throw Error();
        fail("");
      } catch {
        fail("Изменения не сохранены. Повторить");
      }
    });
  }
  function close() {
    open("");
    edit(null);
    ask(false);
    query("");
  }
  function choose(id: string) {
    close();
    select({ id });
  }
  function create(parent = "", cat = filter) {
    close();
    edit({ id: "", title: "", cat: cat < 0 ? 0 : cat, status: 0, parent });
  }
  function commit(t: Task) {
    if (!ready || !t.title.trim()) return;
    const item = {
      ...t,
      title: t.title.trim(),
      id: t.id || crypto.randomUUID?.() || Date.now().toString(36),
    };
    save(
      t.id ? tasks.map((a) => (a.id === t.id ? item : a)) : [...tasks, item],
    );
    setFilter(-1);
    choose(item.id);
  }
  function descendant(t: Task): boolean {
    return (
      !!draft?.id &&
      (t.id === draft.id ||
        (!!t.parent && descendant(tasks.find((p) => p.id === t.parent)!)))
    );
  }
  const done = tasks.filter((t) => t.status === 1).length,
    pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    selected = tasks.find((t) => t.id === focus.id),
    results = tasks.filter((t) =>
      t.title.toLowerCase().includes(q.toLowerCase()),
    ),
    visible = tasks.filter((t) => filter === -1 || t.cat === filter);
  function step(d: number) {
    if (!visible.length) return;
    const i = visible.findIndex((t) => t.id === focus.id);
    choose(visible[(Math.max(-1, i) + d + visible.length) % visible.length].id);
  }
  return (
    <main
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
        if (!panel && !draft && e.key === "ArrowRight") step(1);
        if (!panel && !draft && e.key === "ArrowLeft") step(-1);
      }}
    >
      <header>
        <button
          className="brand"
          onClick={() => {
            setFilter(-1);
            choose("");
          }}
        >
          <Sprite />
          <span>
            DIGITAL <b>TASK TREE</b>
          </span>
        </button>
        <nav>
          <div className="anchor">
            <label className="search">
              <Search />
              <input
                placeholder="Поиск задач..."
                value={q}
                onChange={(e) => query(e.target.value)}
                onFocus={() => open("search")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && results.length) {
                    setFilter(-1);
                    choose(results[0].id);
                    e.currentTarget.blur();
                  }
                }}
              />
            </label>
            {panel === "search" && (
              <div className="menu panel">
                {results.length ? (
                  results.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setFilter(-1);
                        choose(t.id);
                      }}
                    >
                      <Mark status={t.status} />
                      {t.title}
                    </button>
                  ))
                ) : (
                  <p>Задач не найдено</p>
                )}
              </div>
            )}
          </div>
          <div className="anchor">
            <button
              className="categories"
              onClick={() => open(panel === "cats" ? "" : "cats")}
            >
              <Layers3 />
              <span>{cats[filter] || "Категории"}</span>
              <ChevronDown size={15} />
            </button>
            {panel === "cats" && (
              <div className="menu panel">
                {["Все категории", ...cats].map((c, i) => (
                  <div className="row" key={c}>
                    <button
                      onClick={() => {
                        setFilter(i - 1);
                        choose("");
                      }}
                    >
                      {i > 0 && <i style={{ background: colors[i - 1] }} />}
                      {c}
                      {filter === i - 1 && <Check />}
                    </button>
                    {i > 0 && (
                      <input
                        title={"Цвет: " + c}
                        type="color"
                        value={colors[i - 1]}
                        onChange={(e) =>
                          save(
                            tasks,
                            colors.map((v, j) =>
                              j === i - 1 ? e.target.value : v,
                            ),
                          )
                        }
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            disabled={!ready}
            className="primary"
            onClick={() => create()}
          >
            <Plus />
            <span>Новая задача</span>
          </button>
        </nav>
      </header>
      {panel && <div className="catch" onClick={close} />}
      <section>
        <div className="sparkles">
          {Array.from({ length: 125 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((i * 71.637) % 100) + "%",
                top: ((i * i * 31.271) % 100) + "%",
                opacity: 0.18 + (i % 7) * 0.08,
                animationDelay: -i * 0.36 + "s",
              }}
            />
          ))}
        </div>
        <Forest
          tasks={tasks}
          filter={filter}
          focus={focus}
          onEdit={(t) => {
            close();
            edit(t);
          }}
          onSelect={choose}
        />
        <aside className="stats panel">
          <h3>
            <ChartNoAxesColumn /> ПРОГРЕСС
          </h3>
          <div className="total">
            <strong>
              {done} <small>/ {tasks.length}</small>
            </strong>
            <b>{pct}%</b>
          </div>
          <div className="bar">
            <div style={{ width: pct + "%" }} />
          </div>
          {statuses.map((s, i) => (
            <div className="stat" key={s}>
              <Mark status={i} />
              {s}
              <em style={{ color: tones[i] }}>
                {tasks.filter((t) => t.status === i).length}
              </em>
            </div>
          ))}
        </aside>
        <div className="assistant">
          <button
            title="Подсказки Бита"
            onClick={() => open(panel === "help" ? "" : "help")}
          >
            <Sprite bot />
          </button>
          {panel === "help" && (
            <div className="help panel">
              <b>БИТ // НАВИГАЦИЯ</b>
              <p>
                Перетаскивайте дерево и меняйте масштаб колесом. Нажмите на
                ветвь, чтобы приблизить её, или на название, чтобы изменить
                задачу.
              </p>
              <p>Выберите статус «Выполнена», и на ветви распустится цветок.</p>
              <button onClick={close}>Понятно</button>
            </div>
          )}
          <div className="bottext">
            <b>
              БИТ <i />{" "}
            </b>
            <span>
              {done}{" "}
              {done === 1
                ? "цветок"
                : done > 1 && done < 5
                  ? "цветка"
                  : "цветков"}{" "}
              на дереве
            </span>
          </div>
        </div>
        {selected && (
          <div className="current panel">
            <button onClick={() => step(-1)} title="Предыдущая">
              <ChevronLeft />
            </button>
            <button onClick={() => edit(selected)}>
              <i style={{ background: colors[selected.cat] }} />
              {selected.title}
            </button>
            <button onClick={() => step(1)} title="Следующая">
              <ChevronRight />
            </button>
            <button title="Сбросить выбор" onClick={() => choose("")}>
              <X />
            </button>
          </div>
        )}
        {error && (
          <button
            className="error"
            onClick={() => (ready ? save(tasks) : location.reload())}
          >
            {error}
          </button>
        )}
      </section>
      {draft && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              commit(draft);
            }}
          >
            <div className="row">
              <h2>
                {draft.id
                  ? "Задача"
                  : draft.parent
                    ? "Новая подзадача"
                    : "Новая задача"}
              </h2>
              <button type="button" onClick={close}>
                <X />
              </button>
            </div>
            <label>
              Название
              <input
                required
                autoFocus
                maxLength={80}
                placeholder="Что нужно сделать?"
                value={draft.title}
                onChange={(e) => edit({ ...draft, title: e.target.value })}
              />
            </label>
            <label>Статус</label>
            <div className="options">
              {["Активна", "Выполнена", "Важная", "Неясная"].map((s, i) => (
                <button
                  type="button"
                  key={s}
                  style={
                    draft.status === i
                      ? {
                          borderColor: tones[i],
                          color: tones[i],
                          background: tones[i] + "14",
                        }
                      : {}
                  }
                  onClick={() => edit({ ...draft, status: i })}
                >
                  <Mark status={i} />
                  {s}
                </button>
              ))}
            </div>
            <label>
              Категория
              <select
                style={{ color: colors[draft.cat] }}
                value={draft.cat}
                onChange={(e) => edit({ ...draft, cat: +e.target.value })}
              >
                {cats.map((c, i) => (
                  <option key={c} value={i}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Родительская ветвь
              <select
                value={draft.parent}
                onChange={(e) => edit({ ...draft, parent: e.target.value })}
              >
                <option value="">ROOT — ствол</option>
                {tasks
                  .filter((t) => !descendant(t))
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </label>
            {draft.id && (
              <div className="actions">
                <button
                  type="button"
                  onClick={() => create(draft.id, draft.cat)}
                >
                  <GitBranch />
                  Подзадача
                </button>
                <button type="button" onClick={() => choose(draft.id)}>
                  <LocateFixed />
                  Найти
                </button>
                <button
                  type="button"
                  className="delete"
                  title="Удалить"
                  onClick={() => ask(true)}
                >
                  <Trash2 />
                </button>
              </div>
            )}
            {confirm ? (
              <div className="confirm">
                Удалить задачу и все её подзадачи?
                <div className="row">
                  <button type="button" onClick={() => ask(false)}>
                    Отмена
                  </button>
                  <button
                    className="delete"
                    type="button"
                    onClick={() => {
                      save(tasks.filter((t) => !descendant(t)));
                      choose("");
                    }}
                  >
                    Удалить
                  </button>
                </div>
              </div>
            ) : (
              <button
                disabled={!ready || !draft.title.trim()}
                className="primary submit"
              >
                {draft.status === 1 ? (
                  <Flower2 />
                ) : draft.id ? (
                  <Check />
                ) : (
                  <Plus />
                )}
                {draft.id ? "Сохранить" : "Создать задачу"}
              </button>
            )}
          </form>
        </div>
      )}
    </main>
  );
}
