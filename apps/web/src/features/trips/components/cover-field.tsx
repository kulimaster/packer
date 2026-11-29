import { ImageIcon, Search } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/lib/i18n';
import { coverTagMessageKey, coverTags, filterCovers, getCover, type CoverTag } from '../covers';
import { CoverPicker } from './cover-picker';

export type CoverFieldProps = {
  /** Id fotky z registru `covers`, `null` = bez fotky. */
  value: string | null;
  onChange: (coverId: string | null) => void;
  disabled?: boolean;
  /** Otevře výběr hned – pro Storybook a testy. */
  defaultOpen?: boolean;
};

/**
 * Pole formuláře pro výběr výchozí fotky výletu. Zavřené ukazuje náhled vybrané fotky,
 * otevřené mřížku s hledáním a filtrem podle tagů. Neznámé id (fotka zmizela z registru)
 * se zobrazí jako "bez fotky", ale hodnota se nemění, dokud uživatel nevybere jinou.
 */
export function CoverField({
  value,
  onChange,
  disabled = false,
  defaultOpen = false,
}: CoverFieldProps) {
  const { t } = useI18n();
  const labelId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<CoverTag | 'all'>('all');
  const cover = getCover(value);

  const filtered = useMemo(() => filterCovers(query, tag, t), [query, tag, t]);
  // Abecedně podle přeloženého názvu, ne podle id – jinak by česky působilo náhodně.
  const sortedTags = useMemo(
    () =>
      [...coverTags].sort((a, b) =>
        t(coverTagMessageKey[a]).localeCompare(t(coverTagMessageKey[b])),
      ),
    [t],
  );

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
      <span id={labelId} className="text-sm font-semibold text-on-surface">
        {t('tripForm.field.cover')}
      </span>

      <div className="flex items-center gap-3 rounded-input border border-outline bg-surface-container p-2">
        <div className="flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-input bg-gradient-to-br from-primary to-secondary">
          {cover ? (
            <img src={cover.file} alt="" decoding="async" className="size-full object-cover" />
          ) : (
            <ImageIcon className="size-5 text-white" aria-hidden />
          )}
        </div>
        <p className="min-w-0 flex-1 truncate text-sm text-on-surface">
          {cover ? cover.label : t('coverField.none')}
        </p>
        <div className="flex shrink-0 gap-1">
          {cover && !open ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled}
              onClick={() => onChange(null)}
            >
              {t('coverField.remove')}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            aria-expanded={open}
            onClick={() => setOpen((current) => !current)}
          >
            {open ? t('common.close') : cover ? t('coverField.change') : t('coverField.choose')}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="space-y-3 rounded-input border border-outline p-3">
          <Input
            type="search"
            aria-label={t('coverField.searchLabel')}
            placeholder={t('coverField.searchPlaceholder')}
            icon={<Search className="size-4" aria-hidden />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Chip selected={tag === 'all'} onClick={() => setTag('all')} className="h-8 px-3">
              {t('coverField.allTags')}
            </Chip>
            {sortedTags.map((coverTag) => (
              <Chip
                key={coverTag}
                selected={tag === coverTag}
                onClick={() => setTag(coverTag)}
                className="h-8 px-3"
              >
                {t(coverTagMessageKey[coverTag])}
              </Chip>
            ))}
          </div>
          <div className="max-h-80 overflow-y-auto p-1">
            <CoverPicker
              covers={filtered}
              value={value}
              onSelect={(selected) => {
                onChange(selected.id);
                setOpen(false);
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
