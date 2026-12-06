import { DAY_TYPES, DAY_TYPE_LABEL, formatIsoShort, formatMonthDay, formatUsd, type PriceTable } from '@destin/core';

/** Accessible indicative-rate table. Rendered only for approved, non-expired tables (caller checks). */
export function PriceTableView({ table, title, id }: { table: PriceTable; title: string; id: string }) {
  const cell = (n: number | null) => (n === null ? <span aria-label="not listed — ask the operator">—</span> : formatUsd(n));
  return (
    <div className="rates" data-placement="price-table">
      <h3 id={`${id}-h`}>{title}: indicative rates (USD)</h3>
      <div className="rates__scroll" role="region" aria-labelledby={`${id}-h`} tabIndex={0}>
        <table className="rates__table">
          <thead>
            <tr>
              <th scope="col" rowSpan={2}>Duration</th>
              {table.seasons.map((s) => (
                <th scope="colgroup" colSpan={3} key={s.name}>{s.name}<small> {formatMonthDay(s.start)} – {formatMonthDay(s.end)}</small></th>
              ))}
            </tr>
            <tr>
              {table.seasons.flatMap((s) => DAY_TYPES.map((d) => <th scope="col" key={`${s.name}-${d}`}>{DAY_TYPE_LABEL[d]}</th>))}
            </tr>
          </thead>
          <tbody>
            {table.options.map((o) => (
              <tr key={o.label}>
                <th scope="row">{o.label}</th>
                {o.prices.flatMap((p, i) => DAY_TYPES.map((d) => <td key={`${i}-${d}`}>{cell(p[d])}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="rates__legend">
        <li>Weekend = {table.weekendIncludesFriday ? 'Friday, Saturday and Sunday' : 'Saturday and Sunday'}. Holiday dates override weekend and weekday rates.</li>
        {table.holidays.length > 0 && (
          <li>Holiday dates: {table.holidays.map((h) => `${h.name} (${h.start === h.end ? formatIsoShort(h.start) : `${formatIsoShort(h.start)} – ${formatIsoShort(h.end)}`})`).join('; ')}.</li>
        )}
        <li>Listed through {formatIsoShort(table.validThrough)}.{table.note ? ` ${table.note}` : ''}</li>
      </ul>
      <p className="note">Indicative rates only. Availability, fees, taxes, fuel and the final price are confirmed in the operator’s FareHarbor checkout.</p>
    </div>
  );
}
