import React, { useState } from "react";
import { supabase } from "./supabase";

export default function BirthForm({ user, onComplete }) {
  const [form, setForm] = useState({
    full_name: "",
    birth_date: "",
    birth_time: "",
    birth_city: "",
    birth_state: "",
    birth_country: ""
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    setForm(previous => ({ ...previous, [e.target.name]: e.target.value }));
    setError("");
  }

  async function handleSubmit() {
    if (loading) return;
    if (!form.full_name.trim() || !form.birth_date || !form.birth_city.trim() ||
        !form.birth_country.trim()) {
      setError("Please enter your name, date, city, and country of birth.");
      return;
    }
    if (!form.birth_time) {
      setError("An exact birth time is needed to calculate the complete natal and Human Design charts. If you do not know it, we cannot reliably calculate your Ascendant or BodyGraph yet.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !data?.session?.access_token || !user?.id) {
        throw new Error("Please sign in again before generating your chart.");
      }

      // Validate and calculate before saving. The server checks time-zone
      // history and locations, rather than letting the AI guess positions.
      const response = await fetch("/api/chart", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + data.session.access_token
        },
        body: JSON.stringify(form)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.chart) {
        throw new Error(payload.error || "Your chart could not be calculated.");
      }

      const { error: profileError } = await supabase.from("profiles").upsert({
        id: user.id,
        email: user.email,
        full_name: form.full_name.trim()
      });
      if (profileError) throw new Error("Unable to save your profile. Please try again.");

      const { error: chartError } = await supabase.from("charts").insert({
        user_id: user.id,
        full_name: form.full_name.trim(),
        birth_date: form.birth_date,
        birth_time: form.birth_time,
        birth_city: form.birth_city.trim(),
        birth_state: form.birth_state.trim() || null,
        birth_country: form.birth_country.trim()
      });
      if (chartError) throw new Error("Your chart was calculated, but we couldn't save your birth details. Please try again.");

      onComplete({ ...form, verifiedChart: payload.chart });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="birth-wrap">
      <div className="birth-card">
        <img src="/oracle1.png" alt="Cosmyra" className="birth-avatar" />
        <h2 className="birth-title">Tell me when you arrived</h2>
        <p className="birth-sub">This is how I find your stars.</p>
        <div className="birth-field">
          <label>Your full name</label>
          <input name="full_name" value={form.full_name}
            onChange={handleChange} placeholder="Your name" />
        </div>
        <div className="birth-row">
          <div className="birth-field">
            <label>Date of birth</label>
            <input name="birth_date" type="date" value={form.birth_date}
              onChange={handleChange} />
          </div>
          <div className="birth-field">
            <label>Exact local time of birth</label>
            <input name="birth_time" type="time" value={form.birth_time}
              onChange={handleChange} />
          </div>
        </div>
        <div className="birth-row">
          <div className="birth-field">
            <label>City of birth</label>
            <input name="birth_city" value={form.birth_city}
              onChange={handleChange} placeholder="e.g. Chicago" />
          </div>
          <div className="birth-field">
            <label>State / Province</label>
            <input name="birth_state" value={form.birth_state}
              onChange={handleChange} placeholder="e.g. Illinois" />
          </div>
        </div>
        <div className="birth-field">
          <label>Country</label>
          <input name="birth_country" value={form.birth_country}
            onChange={handleChange} placeholder="e.g. United States" />
        </div>
        <p className="birth-note">
          ✦ For an accurate Rising sign and Human Design BodyGraph, an exact birth time is required. We won't guess. Birthplaces not yet in our location database require a manual check.
        </p>
        {error && <p className="birth-error" role="alert">{error}</p>}
        <button className="birth-submit" onClick={handleSubmit} disabled={loading}>
          {loading ? "Calculating your stars..." : "Find my stars"}
        </button>
        <button className="birth-back" onClick={() => window.location.reload()}
          style={{
            background:"transparent", border:"none", color:"#9b9080",
            fontSize:"0.8rem", cursor:"pointer", marginTop:"1rem",
            letterSpacing:"0.1em"
          }}>
          ← Back to Soular
        </button>
      </div>
    </div>
  );
}
