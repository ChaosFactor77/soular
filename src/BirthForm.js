import React, { useState } from "react";
import { supabase } from "./supabase";

export default function BirthForm({ user, onComplete, onBack }) {
  const [form, setForm] = useState({
    birth_date: "", birth_time: "", birth_city: "",
    birth_state: "", birth_country: ""
  });
  const [understood, setUnderstood] = useState(false);
  const [saveChart, setSaveChart] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (loading) return;
    setError("");
    if (!understood) {
      setError("Please review and acknowledge how your birth information is processed.");
      return;
    }
    if (!form.birth_date || !form.birth_time || !form.birth_city.trim() || !form.birth_country.trim()) {
      setError("Enter your exact birth date, time, city and country.");
      return;
    }
    setLoading(true);
    try {
      if (!supabase) throw new Error("Member accounts are unavailable in this testing preview.");
      const {data,error:sessionError}=await supabase.auth.getSession();
      if (sessionError || !data?.session?.access_token || !user?.id) {
        throw new Error("Please sign in to continue.");
      }
      const response=await fetch("/api/chart",{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          Authorization:"Bearer "+data.session.access_token
        },
        body:JSON.stringify(form)
      });
      const payload=await response.json().catch(()=>({}));
      if (!response.ok || !payload.preview) {
        throw new Error(payload.error || "Your chart could not be calculated.");
      }
      // Only member-authorized full charts may be saved, after explicit opt-in.
      if (saveChart && payload.chart) {
        const {error:profileError}=await supabase.from("profiles").upsert({
          id:user.id, email:user.email, marketing_opt_in:marketingOptIn
        });
        if(profileError)throw new Error("Could not update your account preferences.");
        const {error:chartError}=await supabase.from("charts").insert({
          user_id:user.id,
          birth_date:form.birth_date, birth_time:form.birth_time,
          birth_city:form.birth_city.trim(),
          birth_state:form.birth_state.trim() || null,
          birth_country:form.birth_country.trim(),
          calculated_chart:payload.chart
        });
        if(chartError) throw new Error("Chart calculated, but couldn't be saved. Please try again.");
      } else if (marketingOptIn) {
        const {error:profileError}=await supabase.from("profiles").upsert({
          id:user.id,email:user.email, marketing_opt_in:true
        });
        if(profileError) throw new Error("Could not save your email preferences.");
      }
      onComplete({...form,preview:payload.preview,verifiedChart:payload.chart||null,
        saved:Boolean(saveChart&&payload.chart)});
    } catch(err) {
      setError(err.message || "An error occurred.");
    } finally {
      setLoading(false);
    }
  }
  function field(name,label,type="text",placeholder="") {
    return <div className="birth-field" key={name}>
      <label htmlFor={"member-"+name}>{label}</label>
      <input id={"member-"+name} name={name} value={form[name]}
        type={type} placeholder={placeholder} required={name!=="birth_state"}
        onChange={e=>{setForm(p=>({...p,[name]:e.target.value}));setError("");}} />
    </div>;
  }
  return <main className="birth-wrap">
    <form className="birth-card" onSubmit={submit}>
      <img className="birth-avatar" src="/oracle1.png" alt="" />
      <h1 className="birth-title">Your Soular account chart</h1>
      <p className="birth-sub">Free members see a basic preview; eligible members can explore a deeper reading.</p>
      <div className="birth-row">{field("birth_date","Date of birth","date")}{field("birth_time","Exact local birth time","time")}</div>
      <div className="birth-row">{field("birth_city","City of birth","text","City")}{field("birth_state","State or province")}</div>
      {field("birth_country","Country of birth")}
      <fieldset className="guest-notice">
        <legend>Privacy &amp; preferences</legend>
        <p>Soular processes your birth details to calculate the chart. An eligible
        member's Cosmyra questions and calculated chart details are shared with
        Anthropic for AI interpretations. Your account email is stored for sign-in.
        <a href="/privacy.html" target="_blank" rel="noopener noreferrer"> Privacy details</a>.</p>
        <label className="guest-checkbox">
          <input type="checkbox" checked={understood} onChange={e=>setUnderstood(e.target.checked)} />
          <span>I understand how my birth information is processed.</span>
        </label>
        <label className="guest-checkbox">
          <input type="checkbox" checked={saveChart} onChange={e=>setSaveChart(e.target.checked)} />
          <span>Save my complete chart and birth details to my account if my membership allows it. Optional.</span>
        </label>
        <label className="guest-checkbox">
          <input type="checkbox" checked={marketingOptIn} onChange={e=>setMarketingOptIn(e.target.checked)} />
          <span>Opt in to occasional Soular promotional emails. Optional; not required.</span>
        </label>
        <p>If you don't select save, Soular will not write this new chart to the chart database.</p>
      </fieldset>
      {error && <p role="alert" className="birth-error">{error}</p>}
      <button className="birth-submit" type="submit" disabled={loading}>
        {loading?"Calculating...":"View my chart"}
      </button>
      <button className="guest-secondary" type="button" onClick={onBack}>Back to Soular</button>
    </form>
  </main>;
}
