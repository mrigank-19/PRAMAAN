// Inference for the copilot's trained language model (intent classifier, slot tagger, value extractor).
// Ported unchanged from the PRAMAAN Copilot project; the weights live in public/copilot/checkpoint.json.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Model = any;
export interface Inference { intent: string; confidence: number; slots: { field?: string; value?: string; invoice?: string; choice?: string } }

export function lexiconMatch(tokens: string[], lexicon: Record<string, string>): { label: string; start: number; length: number } | null {
  let best: { label: string; start: number; length: number } | null = null;
  for (const [label, terms] of Object.entries(lexicon)) {
    for (const term of terms.split("|")) {
      const words = term.toLowerCase().split(" ");
      if (best && words.length <= best.length) continue;
      const start = tokens.findIndex((_, i) => words.every((w,j) => tokens[i+j] === w));
      if (start >= 0) best = {label, start, length:words.length};
    }
  }
  return best;
}
function extractValue(raw: string[], tokens: string[], fieldMatch: { label: string; start: number; length: number } | null, span: any): string | undefined {
  const ordinary = new Set(span.ordinary);
  const bool = (value: boolean) => value ? "True" : "False";
  const weights = span.weights;
  let best = 0.2, result: string | undefined;
  for (let a=0; a<tokens.length; a++) {
    for (let b=a+1; b<=Math.min(tokens.length,a+10); b++) {
      if (fieldMatch && a < fieldMatch.start+fieldMatch.length && b > fieldMatch.start) continue;
      const left=tokens[a-1]??"^",right=tokens[b]??"$",inside=tokens.slice(a,b);
      const shape=inside[0].includes("@")?"mail":/^\+?\d+$/.test(inside[0])?"digits":"word";
      const field=fieldMatch?.label.replace(/_/g," ")??"";
      if(field==="email" && !(inside.length===1 && /^[^@ ]+@[^@ ]+\.[^@ ]+$/.test(inside[0])))continue;
      if(field==="phone" && !/^\+?[\d ()-]{7,24}$/.test(inside.join(" ")))continue;
      const keys: string[]=["anyMail="+bool(inside.some(w=>w.includes("@"))),"onlyMail="+bool(inside.length===1 && shape==="mail"),"onlyDigits="+bool(inside.length===1 && shape==="digits"),"tailWord="+right+"/"+field,"headWord="+left+"/"+field,"bias","left="+left,"right="+right,"edges="+left+"/"+right,
        "left2="+tokens.slice(Math.max(0,a-2),a).join("/"),"right2="+tokens.slice(b,b+2).join("/"),
        "begin="+bool(a===0),"end="+bool(b===tokens.length),"len="+Math.min(5,b-a),
        "shape="+shape,"shapeField="+field+"/"+shape,
        "common="+Math.min(3,inside.filter(w=>ordinary.has(w)).length),
        "firstCommon="+bool(ordinary.has(inside[0])),"lastCommon="+bool(ordinary.has(inside[inside.length-1])),
        "leftCommon="+bool(ordinary.has(left)),"rightCommon="+bool(ordinary.has(right))];
      const score=keys.reduce((sum: number,k: string)=>sum+(weights[k]??0),0);
      if(score>best){best=score;result=raw.slice(a,b).join(" ");}
    }
  }
  return result;
}

export function infer(text: string, bundle: Model): Inference {
  const raw=text.normalize("NFKC").trim().split(/\s+/u).map(s=>s.replace(/^[.?!,;:।]+|[.?!,;:।]+$/gu,"")).filter(Boolean);
  const tokens=raw.map(s=>s.toLowerCase());
  function features(words: string[]): string[] {
    const set=new Set<string>();
    for(const w of words){
      set.add("w:"+w);const cs=Array.from("<"+w+">");
      for(const n of [2,3,4])for(let i=0;i+n<=cs.length;i++)set.add("g:"+cs.slice(i,i+n).join(""));
    }
    return [...set];
  }
  function score(f: string[], m: any): [string, number] {
    const ids: number[]=f.filter(k=>Object.prototype.hasOwnProperty.call(m.vocab,k)).map(k=>m.vocab[k]);
    const h=new Float64Array(m.out.length);
    for(const id of ids)for(let i=0;i<h.length;i++)h[i]+=m.emb[id][i];
    const logits: number[]=m.labels.map((_: string,j: number)=>h.reduce((s,x,i)=>s+x*m.out[i][j],0)/Math.sqrt(Math.max(ids.length,1)));
    const best=Math.max(...logits);return [m.labels[logits.indexOf(best)],1/logits.reduce((s,z)=>s+Math.exp(z-best),0)];
  }
  const [label,confidence]=score(features(tokens),bundle.intent);
  const slots: Inference["slots"]={};
  if (["find_payments","explain_invoice","link_payment"].includes(label)) {
    tokens.forEach((w,i)=>{
      if(!/^\d{1,12}$/.test(w))return;
      const shape=w.length>6?"longnum":"num";
      const [tag,prob]=score([...features([w]),"shape:"+shape,"prev:"+(tokens[i-1]??"^"),"next:"+(tokens[i+1]??"$")],bundle.slot);
      if(tag==="I" && prob>=.5)slots.invoice=raw[i];
    });
  }
  // Constrain categorical slots to their learned domain and repeatable surface forms.
  const fieldMatch=lexiconMatch(tokens,bundle.lexicons.fields);
  const choiceMatch=lexiconMatch(tokens,bundle.lexicons.choices);
  if(["edit_field","read_passport"].includes(label) && fieldMatch)slots.field=fieldMatch.label.replace(/_/g," ");
  if(label==="link_payment" && choiceMatch)slots.choice=choiceMatch.label;
  if(label==="edit_field" && score(features(tokens),bundle.presence)[0]==="present"){
    const value=extractValue(raw,tokens,fieldMatch,bundle.span);
    if(value)slots.value=value;
  }
  return {intent:confidence<bundle.threshold?"clarify":label,confidence,slots};
}
