import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import NavBar from "../components/NavBar";
import {
  fetchQuestion,
  fetchNextQuestion,
  fetchQuestionResults,
  fetchOwnVote,
  calcTruthGap,
  calcChoiceTruthGap,
  calcRankedTruthGap,
} from "../lib/data";
import { useAuth } from "../lib/auth";
import ChoiceResults from "../components/question-types/ChoiceResults";
import RankedResults from "../components/question-types/RankedResults";

function briefText(raw) {
  try {
    const brief = typeof raw === "string" ? JSON.parse(raw) : raw;
    return typeof brief?.plain_english === "string"
      ? brief.plain_english
      : "Open the question for background and sources.";
  } catch {
    return "Open the question for background and sources.";
  }
}
function StatementResults({ all, verified }) {
  return (
    <section className="release-result-card">
      <h2>Where people stand</h2>
      <p className="release-note">
        Gold: all responses
        {verified ? " · Teal: reviewed identity-verified responses" : ""}
      </p>
      {["Disagree", "Neutral", "Agree"].map((label) => (
        <div key={label} className="release-result-row">
          <div>
            <span>{label}</span>
            <strong>{all[label]}%</strong>
          </div>
          <div className="release-bar">
            <span style={{ width: all[label] + "%" }} />
          </div>
          {verified && (
            <>
              <div className="release-note">
                Identity-verified: {verified[label]}%
              </div>
              <div className="release-bar verified">
                <span style={{ width: verified[label] + "%" }} />
              </div>
            </>
          )}
        </div>
      ))}
    </section>
  );
}
export default function Results() {
  const { id } = useParams();
  const { user } = useAuth();
  const [state, setState] = useState({ loading: true });
  const [retry, setRetry] = useState(0);
  const [shareStatus, setShareStatus] = useState("");
  useEffect(() => {
    let active = true;
    setState({ loading: true });
    setShareStatus("");
    Promise.all([
      fetchQuestion(id),
      fetchQuestionResults(id),
      fetchOwnVote(id, user?.id),
    ])
      .then(async ([question, results, own]) => {
        const next = await fetchNextQuestion(question, user?.id).catch(
          () => null,
        );
        if (active) setState({ question, results, own, next });
      })
      .catch((error) => {
        if (active) setState({ error: error.message });
      });
    return () => {
      active = false;
    };
  }, [id, user?.id, retry]);
  async function share() {
    const url = window.location.origin + "/vote/" + id;
    try {
      if (navigator.share)
        await navigator.share({
          title: "Pulse by Matrixter",
          text: state.question.text,
          url,
        });
      else {
        await navigator.clipboard.writeText(url);
        setShareStatus("Question link copied. Your answer is not included.");
      }
    } catch (error) {
      if (error.name !== "AbortError")
        setShareStatus(
          "Could not share automatically. Copy this question link: " + url,
        );
    }
  }
  const { question: q, results: r, own, next } = state;
  const all = r?.all,
    verified = r?.verified;
  const gap = verified
    ? q.type === "choice"
      ? calcChoiceTruthGap(all, verified)
      : q.type === "ranked"
        ? calcRankedTruthGap(all, verified)
        : calcTruthGap(all, verified)
    : null;
  const ownText = own
    ? q.type === "choice"
      ? own.choice_value
      : q.type === "ranked"
        ? own.ranked_values?.join(" → ")
        : own.spectrum_value + "/100 on the agreement scale"
    : null;
  let summary = "";
  if (all?.total) {
    if (q.type === "choice") {
      const leaders = all.options.filter(
        (o) => o.pct === Math.max(...all.options.map((o) => o.pct)),
      );
      summary =
        leaders.length === 1
          ? leaders[0].pct + "% chose “" + leaders[0].label + "”."
          : "The leading answers are currently tied.";
    } else if (q.type === "ranked") {
      summary =
        "“" +
        all.options[0]?.label +
        "” has the highest average priority so far.";
    } else {
      summary =
        all.Agree +
        "% agree, " +
        all.Neutral +
        "% are in the middle, and " +
        all.Disagree +
        "% disagree.";
    }
  }
  return (
    <div className="page">
      <NavBar />
      <main className="release-readable">
        <Link to="/feed">← Back to questions</Link>
        {state.loading ? (
          <p role="status">Loading the responses…</p>
        ) : state.error ? (
          <div className="release-notice" role="alert">
            <h1>We couldn't load these results.</h1>
            <p>{state.error}</p>
            <button
              className="release-secondary"
              onClick={() => setRetry((n) => n + 1)}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <p className="release-eyebrow">{q.category} · Results</p>
            <h1 style={{ fontSize: "clamp(28px,4vw,40px)" }}>{q.text}</h1>
            {ownText && (
              <div className="release-own-answer">
                <strong>Your response</strong>
                <div>{ownText}</div>
              </div>
            )}
            <div className="release-results-summary">
              <p>
                {r.total} {r.total === 1 ? "response" : "responses"}
              </p>
              {verified && (
                <p>{verified.total} reviewed identity-verified responses</p>
              )}
            </div>
            {!r.visible ? (
              <div className="release-notice">
                <h2>The reveal is still ahead.</h2>
                <p>
                  {q.reveal_mode === "date"
                    ? "Results open " +
                      new Date(q.reveal_date).toLocaleString() +
                      "."
                    : "Results open at " +
                      (q.reveal_threshold || 10) +
                      " responses. " +
                      Math.max(0, (q.reveal_threshold || 10) - r.total) +
                      " more to go."}
                </p>
                <Link className="release-primary" to={"/vote/" + id}>
                  Open the question
                </Link>
              </div>
            ) : (
              <>
                {all?.total > 0 ? (
                  <>
                    <p style={{ fontSize: 20, lineHeight: 1.6 }}>{summary}</p>
                    <p className="release-note">
                      {all.total < 20
                        ? "An early snapshot from a small group. Every response can change the picture."
                        : "A snapshot of people who chose to participate, not a representative survey."}
                    </p>
                    {q.type === "choice" ? (
                      <ChoiceResults
                        allResults={all}
                        verifiedResults={verified}
                        canSeeSplit={!!verified}
                      />
                    ) : q.type === "ranked" ? (
                      <RankedResults
                        allResults={all}
                        verifiedResults={verified}
                        canSeeSplit={!!verified}
                      />
                    ) : (
                      <StatementResults all={all} verified={verified} />
                    )}
                  </>
                ) : (
                  <div className="release-notice">
                    <h2>Your perspective can start this.</h2>
                    <p>No responses yet. Be the first to answer.</p>
                    <Link className="release-primary" to={"/vote/" + id}>
                      Answer this question →
                    </Link>
                  </div>
                )}
                <section className="release-result-card">
                  <p className="release-eyebrow">Truth Gap</p>
                  {gap !== null ? (
                    <>
                      <h2>
                        {gap}{" "}
                        {q.type === "ranked"
                          ? "score points"
                          : "percentage points"}
                      </h2>
                      <p>
                        The largest difference between all responses and the
                        reviewed identity-verified group
                        {q.type === "ranked"
                          ? " on a normalised 0–100 ranking scale"
                          : ""}
                        .
                      </p>
                    </>
                  ) : (
                    <>
                      <h2>Comparison not available yet</h2>
                      <p className="release-note">
                        We need at least five responses from reviewed identities
                        before showing this comparison. Earlier beta
                        verification labels do not qualify.
                      </p>
                    </>
                  )}
                  <p className="release-note">
                    Identity checks do not make opinions factual truth. The
                    verified group is a subset of all responses.
                  </p>
                </section>
              </>
            )}
            <div className="release-actions">
              {next ? (
                <Link className="release-primary" to={"/vote/" + next.id}>
                  Try another question →
                </Link>
              ) : (
                <Link className="release-primary" to="/feed">
                  Explore questions
                </Link>
              )}
              <button className="release-secondary" onClick={share}>
                Invite a perspective ↗
              </button>
            </div>
            <p className="release-share-status" role="status">
              {shareStatus}
            </p>
            {q.brief && (
              <details className="release-notice">
                <summary>More context</summary>
                <p>{briefText(q.brief)}</p>
                <Link to={"/vote/" + id}>Read the question brief →</Link>
              </details>
            )}
          </>
        )}
      </main>
    </div>
  );
}
