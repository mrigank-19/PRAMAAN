import { useState } from "react";
import { isValidGstin, savePrefillGstin } from "../../lib/prefill";
import { useStartFlow } from "./shared";

export default function StartProfile() {
  const { go, signedIn } = useStartFlow();
  const [gstin, setGstin] = useState("");
  const [error, setError] = useState(false);
  return (
    <form
      className="paper-start"
      data-testid="hero-form"
      onSubmit={(e) => {
        e.preventDefault();
        const value = gstin.trim().toUpperCase();
        if (!signedIn && value) {
          if (!isValidGstin(value)) return setError(true);
          savePrefillGstin(value);
        }
        go();
      }}
    >
      {!signedIn && (
        <>
          <label htmlFor="hero-gstin">GSTIN (optional)</label>
          <input
            id="hero-gstin"
            maxLength={15}
            placeholder="29ABCDE1234F1Z5"
            value={gstin}
            aria-invalid={error}
            onChange={(e) => {
              setGstin(e.target.value);
              setError(false);
            }}
          />
          <button
            type="button"
            onClick={() => {
              setGstin("29ABCDE1234F1Z5");
              setError(false);
            }}
          >
            Use demo GSTIN
          </button>
        </>
      )}
      <button type="submit">{signedIn ? "Open dashboard" : "Create your passport"}</button>
      {error && <p role="alert">Enter a 15-character GSTIN, like 29ABCDE1234F1Z5.</p>}
    </form>
  );
}
