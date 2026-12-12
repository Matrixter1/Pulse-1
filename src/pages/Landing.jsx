import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import NavBar from "../components/NavBar";
import QuestionMedia from "../components/QuestionMedia";
import { fetchQuestions } from "../lib/data";
import { saveDraft } from "../lib/drafts";
import { getOptimizedFeedMediaUrl } from "../lib/mediaUrls";
export default function Landing() {
  const [questions, setQuestions] = useState([]);
  const [status, setStatus] = useState("loading");
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    fetchQuestions()
      .then((q) => {
        if (active) {
          setQuestions(q);
          setStatus("ready");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);
  const featured = questions.find((q) => q.featured) || questions[0];
  let options = [];
  try {
    options =
      typeof featured?.options === "string"
        ? JSON.parse(featured.options)
        : featured?.options || [];
  } catch {
    options = [];
  }
  const type = featured?.type || "statement";
  function answer(value) {
    saveDraft(
      featured.id,
      type === "choice" ? { choiceValue: value } : { spectrumValue: value },
    );
    navigate("/vote/" + featured.id);
  }
  return (
    <div className="page release-landing">
      <NavBar />
      <main>
        <section className="release-hero">
          <div className="release-intro">
            <p className="release-eyebrow">
              A little curiosity. A different perspective.
            </p>
            <h1>
              What do
              <br /> <em>you think?</em>
            </h1>
            <p>
              Share your view. Discover how others respond. One thoughtful
              question at a time.
            </p>
            <div className="release-actions">
              <a className="release-primary" href="#featured-question">
                Try a question <span aria-hidden="true">↓</span>
              </a>
              <Link className="release-secondary" to="/feed">
                Explore questions
              </Link>
            </div>
            <p className="release-note">
              Browse freely · Sign in to submit · You choose what to share
            </p>
          </div>
          <article id="featured-question" className="release-featured">
            {status === "loading" ? (
              <p role="status">Finding a question for you…</p>
            ) : status === "error" ? (
              <div role="alert">
                <h2>Questions couldn't load.</h2>
                <p>Please try the feed again.</p>
                <Link to="/feed">Open the feed →</Link>
              </div>
            ) : featured ? (
              <>
                <div className="release-eyebrow">
                  Featured question <span>· {featured.category}</span>
                </div>
                <h2>{featured.text}</h2>
                {type === "ranked" ? (
                  <>
                    <p>
                      Put the options in your order. See what others prioritise.
                    </p>
                    <Link
                      className="release-primary"
                      to={"/vote/" + featured.id}
                    >
                      Rank the options →
                    </Link>
                  </>
                ) : (
                  <div className="release-answers">
                    {(type === "choice"
                      ? options
                      : ["Disagree", "Mixed", "Agree"]
                    ).map((answerText, index) => (
                      <button
                        key={answerText}
                        onClick={() =>
                          answer(
                            type === "choice"
                              ? answerText
                              : [15, 50, 85][index],
                          )
                        }
                      >
                        {answerText}
                        <span aria-hidden="true">↗</span>
                      </button>
                    ))}
                  </div>
                )}
                <p className="release-note">
                  Your answer is a draft until you submit it.
                </p>
                {getOptimizedFeedMediaUrl(featured) && (
                  <div className="release-featured-media">
                    <QuestionMedia
                      src={getOptimizedFeedMediaUrl(featured)}
                      alt=""
                      variant="card"
                    />
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>The next question is on its way.</h2>
                <Link to="/suggestions">Suggest a question →</Link>
              </>
            )}
          </article>
        </section>
        <section className="release-how">
          <div>
            <span>01 / Explore</span>
            <h2>Find your question.</h2>
            <p>Everyday choices, bigger ideas, and everything in between.</p>
          </div>
          <div>
            <span>02 / Respond</span>
            <h2>Make it yours.</h2>
            <p>
              Choose an answer, place yourself on a spectrum, or rank what
              matters.
            </p>
          </div>
          <div>
            <span>03 / Discover</span>
            <h2>See another perspective.</h2>
            <p>
              Explore the distribution of responses, then try another question.
            </p>
          </div>
        </section>
        <section className="release-explore">
          <div>
            <p className="release-eyebrow">Follow your curiosity</p>
            <h2>Three ways to have a say.</h2>
          </div>
          <div className="release-formats">
            {[
              ["Signal", "How strongly do you agree?", "statement"],
              ["Decide", "Which answer fits you?", "choice"],
              ["Rank", "What comes first for you?", "ranked"],
            ].map(([label, copy, type]) => (
              <Link key={type} to={"/feed?type=" + type}>
                <h3>{label} ↗</h3>
                <p>{copy}</p>
              </Link>
            ))}
          </div>
        </section>
        <section className="release-explainer">
          <p className="release-eyebrow">Understanding the Truth Gap</p>
          <h2>
            Different responses.
            <br />A clearer comparison.
          </h2>
          <p>
            The Truth Gap compares all responses with an identity-verified
            group. It measures a difference in opinion, not factual truth.
            Sample sizes and who participates matter.
          </p>
          <Link className="release-secondary" to="/verify">
            About identity verification →
          </Link>
        </section>
      </main>
      <footer className="release-footer">
        <a href="https://www.matrixter.com">Matrixter</a>
        <Link to="/suggestions">Suggest a question</Link>
        <Link to="/upcoming">What's next</Link>
        <span>© {new Date().getFullYear()} Matrixter</span>
      </footer>
    </div>
  );
}
