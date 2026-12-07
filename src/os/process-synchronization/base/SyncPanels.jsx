export function StateHudPanel(props) {
  const panelClass = props.className ? `mutex-hud-panel ${props.className}` : 'mutex-hud-panel';
  return (
    <aside className={panelClass}>
      <header className="mutex-hud-header">
        <span>{props.title}</span>
      </header>
      {props.children}
    </aside>
  );
}

export function HudRow(props) {
  return (
    <div className="mutex-hud-row" data-label={props.label}>
      <span className="hud-label" style={{ color: props.labelColor }}>{props.label}</span>
      <output className="hud-value" data-val={String(props.value)} style={{ color: props.valueColor, fontWeight: 700 }}>
        {props.value}
      </output>
    </div>
  );
}
