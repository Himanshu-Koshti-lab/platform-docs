import React, { useState } from "react";
import { Source, Examples } from "./Source";
import { recipes } from "./recipes";

function Recipe({ id }) {
  const { label, choices } = recipes[id];
  const [choice, setChoice] = useState(Object.keys(choices)[0]);
  const recipe = choices[choice];
  return (
    <section className="recipe">
      <h3>{label}</h3>
      <div className="switches">
        {Object.keys(choices).map((k) => (
          <button
            key={k}
            aria-pressed={choice === k}
            onClick={() => setChoice(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <h4>{recipe.title}</h4>
      <p>{recipe.text}</p>
      {recipe.command && <pre>{recipe.command}</pre>}
      {recipe.note && <p>{recipe.note}</p>}
      <Examples paths={recipe.files} />
      {recipe.sources.map((p) => (
        <Source key={p} path={p} />
      ))}
    </section>
  );
}

export default function Workflow({ id, data, number }) {
  const idx = Number(number) - 1;
  const index = Number.isInteger(idx) && data.steps[idx] ? idx : 0;
  const step = data.steps[index],
    go = (i) => {
      location.hash = id + "/" + (i + 1);
    };
  return (
    <>
      <p className="intro">{data.intro}</p>
      <div className="workflow">
        <nav className="stepnav" aria-label={data.title + " steps"}>
          <h2>Workflow steps</h2>
          {data.steps.map(({ title }, i) => (
            <button
              aria-current={i === index ? "step" : undefined}
              className={i === index ? "chosen" : ""}
              key={title}
              onClick={() => go(i)}
            >
              <span>{i + 1}</span>
              {title}
            </button>
          ))}
        </nav>
        <article className="step" key={index}>
          <span className="eyebrow">
            Step {index + 1} of {data.steps.length}
          </span>
          <h2>{step.title}</h2>
          <span className="chip">{step.role}</span>
          <p>{step.body}</p>
          {step.exchanges && (
            <section className="exchanges">
              <h3>What crosses each connection</h3>
              <div className="tablewrap">
                <table>
                  <thead>
                    <tr>
                      <th>From</th>
                      <th>To</th>
                      <th>Exchange</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.exchanges.map(([from, to, message]) => (
                      <tr key={from + to}>
                        <td>{from}</td>
                        <td>{to}</td>
                        <td>{message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <ol className="actions">
            {step.actions.map((action) => (
              <li key={action}>{action}</li>
            ))}
          </ol>
          {step.panel && <Recipe id={step.panel} />}
          {step.command && <pre>{step.command}</pre>}
          {step.note && <aside className="stepnote">{step.note}</aside>}
          <Examples paths={step.files} />
          <section className="verify">
            <h3>What to verify</h3>
            <p>{step.check}</p>
          </section>
          <h3>Source files</h3>
          {step.sources.map((path) => (
            <Source key={path} path={path} />
          ))}
          <div className="controls">
            <button disabled={!index} onClick={() => go(index - 1)}>
              Previous
            </button>
            <button
              disabled={index === data.steps.length - 1}
              onClick={() => go(index + 1)}
            >
              Next step
            </button>
          </div>
        </article>
      </div>
      {data.gap && (
        <aside className="gap">
          <div>
            <h3>Documentation gaps</h3>
            <p>{data.gap}</p>
          </div>
        </aside>
      )}
    </>
  );
}
