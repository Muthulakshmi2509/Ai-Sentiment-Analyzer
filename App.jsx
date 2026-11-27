const { useState, useEffect, useRef } = React;

const POS_WORDS = new Set([
  "good", "great", "love", "amazing", "awesome", "happy", "excellent",
  "best", "wonderful", "enjoy", "beautiful", "perfect", "fantastic",
  "nice", "brilliant", "like", "fun", "helpful", "easy", "fast", "clean", "smart"
]);

const NEG_WORDS = new Set([
  "bad", "terrible", "hate", "awful", "worst", "sad", "horrible", "poor",
  "boring", "angry", "ugly", "disappointing", "useless", "slow", "annoying",
  "broken", "waste", "difficult", "dirty", "stupid", "not", "never"
]);

const EXAMPLES = [
  "I love this amazing course",
  "This was not good at all",
  "The service was terrible and slow",
  "The food was surprisingly decent"
];

function App() {
  const [text, setText] = useState("");
  const [modelReady, setModelReady] = useState(false);
  const [statusText, setStatusText] = useState("Loading AI model...");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const classifierRef = useRef(null);

  useEffect(() => {
    let isMounted = true;

    async function loadModel() {
      try {
        const pipe = await window.transformersPipeline(
          "sentiment-analysis",
          "Xenova/distilbert-base-uncased-finetuned-sst-2-english"
        );
        if (isMounted) {
          classifierRef.current = pipe;
          setModelReady(true);
          setStatusText("AI Model Ready");
        }
      } catch (err) {
        console.error(err);
        if (isMounted) {
          setStatusText("Model Load Error");
        }
      }
    }

    if (window.transformersPipeline) {
      loadModel();
    } else {
      window.addEventListener("transformers-loaded", loadModel, { once: true });
    }

    return () => {
      isMounted = false;
      window.removeEventListener("transformers-loaded", loadModel);
    };
  }, []);

  const highlightWords = (input) => {
    return input.split(/(\s+)/).map((part, index) => {
      const clean = part.toLowerCase().replace(/[^a-z]/g, "");
      if (POS_WORDS.has(clean)) {
        return <span key={index} className="pos">{part}</span>;
      }
      if (NEG_WORDS.has(clean)) {
        return <span key={index} className="neg">{part}</span>;
      }
      return <span key={index}>{part}</span>;
    });
  };

  const analyzeText = async (inputOverride) => {
    const query = (inputOverride ?? text).trim();
    if (!query || !classifierRef.current) return;

    setAnalyzing(true);
    try {
      const output = await classifierRef.current(query);
      const top = output[0];

      let isPositive = top.label === "POSITIVE";
      let score = top.score;
      if (score < 0.5) {
        isPositive = !isPositive;
        score = 1 - score;
      }

      const confidence = Math.round(score * 100);
      const sentiment = isPositive ? "Positive" : "Negative";
      const emoji = isPositive ? "😊" : "☹️";
      const cls = isPositive ? "positive" : "negative";

      const newResult = {
        text: query,
        sentiment,
        confidence,
        emoji,
        cls
      };

      setResult(newResult);
      setHistory((prev) => [newResult, ...prev.slice(0, 4)]);
    } catch (err) {
      console.error("Prediction failed:", err);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleChipClick = (sample) => {
    setText(sample);
    if (modelReady) {
      analyzeText(sample);
    }
  };

  return (
    <main className="app">
      <div className="header-row">
        <div className="brand">
          <div className="logo-box" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              <path d="M8.5 12h2l1.5-3 2 6 1.5-3h2" />
            </svg>
          </div>
          <h1>AI Sentiment Analyzer</h1>
        </div>

        <span className={`badge ${modelReady ? "ready" : ""}`}>
          {statusText}
        </span>
      </div>

      <p className="sub">
        Binary sentiment analysis (Positive or Negative) using DistilBERT in your browser.
      </p>

      <textarea
        rows="4"
        placeholder="Type or paste your sentence here..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <div className="examples">
        {EXAMPLES.map((ex, i) => (
          <button
            key={i}
            type="button"
            className="chip"
            onClick={() => handleChipClick(ex)}
          >
            {ex}
          </button>
        ))}
      </div>

      <button
        type="button"
        className="main"
        disabled={!modelReady || analyzing || !text.trim()}
        onClick={() => analyzeText()}
      >
        {!modelReady
          ? "Downloading Pre-Trained Model (First Time Only)..."
          : analyzing
          ? "Analyzing..."
          : "Analyze Sentiment"}
      </button>

      {result && (
        <section className={`result ${result.cls}`}>
          <div className="emoji">{result.emoji}</div>
          <h2>{result.sentiment}</h2>
          <p className="score-text">Model Confidence: {result.confidence}%</p>
          <div className="meter">
            <div
              id="meterFill"
              style={{ width: `${result.confidence}%` }}
            />
          </div>
          <p className="marked">{highlightWords(result.text)}</p>
        </section>
      )}

      {history.length > 0 && (
        <>
          <h3>Recent checks</h3>
          <ul id="history">
            {history.map((item, idx) => (
              <li key={idx}>
                <span>{item.text}</span>
                <b className={item.cls === "positive" ? "tag-pos" : "tag-neg"}>
                  {item.sentiment} ({item.confidence}%)
                </b>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);