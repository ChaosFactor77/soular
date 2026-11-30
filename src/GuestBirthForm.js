import React, { useState } from "react";

const EMPTY = {
  birth_date: "", birth_time: "", birth_city: "",
  birth_state: "", birth_country: ""
};

export default function GuestBirthForm({ onComplete, onBack }) {
  const [birth, setBirth] = useState(EMPTY);
  const [understood, setUnderstood] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (loading) return;
    setError("");
    if (!understood) {
      setError("Please acknowledge how your information is used to calculate the preview.");
      return;
    }
    if (!birth.birth_date || !birth.birth_time || !birth.birth_city.trim() ||
        !birth.birth_country.trim()) {
      setError("Enter an exact birth date, time, city and country for the complete preview.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/chart-preview", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(birth)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.preview) {
        throw new Error(payload.error || "Your preview could not be calculated.");
      }
      onComplete(payload.preview);
    } catch (err) {
      setError(err.message || "Unable to calculate your preview.");
    } finally {
      setLoading(false);
    }
  }

  function input(name, label, placeholder, type = "text", required = false) {
    return (
      <div className="birth-field" key={name}>
        <label htmlFor={"guest-" + name}>{label}</label>
        <input id={"guest-" + name} name={name} type={type}
          value={birth[name]} placeholder={placeholder}
          required={required}
          onChange={e => {
            setBirth(previous => ({...previous, [name]: e.target.value}));
            setError("");
          }} />
      </div>
    );
  }

  return (
    <main className="birth-wrap">
      <form className="birth-card" onSubmit={submit}>
        <img src="/oracle1.png" alt="" className="birth-avatar" />
        <h1 className="birth-title">Your free Soular preview</h1>
        <p className="birth-sub">Discover your basic astrology and Human Design placements. No account, email, or payment is needed.</p>
        <div className="birth-row">
          {input("birth_date", "Date of birth", "", "date", true)}
          {input("birth_time", "Exact local time of birth", "", "time", true)}
        </div>
        <div className="birth-row">
          {input("birth_city", "City of birth", "City", "text", true)}
          {input("birth_state", "State / province", "If applicable")}
        </div>
        {input("birth_country", "Country of birth", "Country", "text", true)}
        <p className="birth-note">
          Exact birth time and a recognizable birthplace are needed for the
          Rising sign and full Human Design preview. We will not guess.
        </p>
        <fieldset className="guest-notice">
          <legend>Your information stays yours</legend>
          <p>
            Soular sends these details to its server to calculate this preview.
            The free preview does not create an account, save a chart in the member
            database, or contact Cosmyra's external AI service. Your browser
            displays the result for this visit; normal infrastructure security
            logs may still be retained. <a href="/privacy.html" target="_blank"
            rel="noopener noreferrer">Read privacy details</a>.
          </p>
          <label className="guest-checkbox">
            <input type="checkbox" checked={understood}
              onChange={e => setUnderstood(e.target.checked)} />
            <span>I understand how my birth details are used for this one-time preview.</span>
          </label>
        </fieldset>
        {error && <p className="birth-error" role="alert">{error}</p>}
        <button type="submit" className="birth-submit" disabled={loading}>
          {loading ? "Calculating..." : "View my free chart"}
        </button>
        <button type="button" className="guest-secondary" onClick={onBack}>Back to Soular</button>
      </form>
    </main>
  );
}
