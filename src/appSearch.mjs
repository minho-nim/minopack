// Use the same matching rules in the dashboard and the full catalog.
function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
}
export function matchesApp(app, query) {
  const fields = [app.name, app.category, app.short, app.description].map(normalize);
  return query.trim().split(/\s+/).every(word =>
    fields.some(field => field.includes(normalize(word)))
  );
}
