import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { translate } from '@/lib/i18n/translate';
import { covers, filterCovers } from '../covers';
import { CoverField } from './cover-field';
import { TripForm } from './trip-form';

const t = (key: Parameters<typeof translate>[1]) => translate('cs', key);

describe('filterCovers', () => {
  it('bez filtru vrátí všechny fotky', () => {
    expect(filterCovers('', 'all', t)).toHaveLength(covers.length);
  });

  it('najde fotku podle českého názvu tagu', () => {
    const result = filterCovers('hory', 'all', t);
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((cover) => cover.tags.includes('mountain'))).toBe(true);
  });

  it('kombinuje hledání s tagem', () => {
    expect(filterCovers('tokyo', 'europe', t)).toEqual([]);
    expect(filterCovers('tokyo', 'asia', t).map((cover) => cover.id)).toEqual(['asia-tokyo']);
  });
});

describe('CoverField', () => {
  it('vybere fotku z mřížky a zavře výběr', async () => {
    const onChange = vi.fn();
    const events = userEvent.setup();
    render(<CoverField value={null} onChange={onChange} />);

    expect(screen.getByText('Bez fotky')).toBeInTheDocument();
    await events.click(screen.getByRole('button', { name: 'Vybrat fotku' }));
    await events.type(screen.getByRole('searchbox', { name: 'Hledat fotku' }), 'kyoto');
    await events.click(screen.getByRole('button', { name: 'Kyoto' }));

    expect(onChange).toHaveBeenCalledWith('asia-kyoto');
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('filtr podle tagu zúží mřížku', async () => {
    const events = userEvent.setup();
    render(<CoverField value={null} onChange={() => undefined} defaultOpen />);

    await events.click(screen.getByRole('button', { name: 'Lyže' }));

    const grid = screen.getByRole('list');
    expect(within(grid).getAllByRole('button').length).toBe(
      covers.filter((cover) => cover.tags.includes('ski')).length,
    );
  });

  it('vybranou fotku jde odebrat', async () => {
    const onChange = vi.fn();
    const events = userEvent.setup();
    render(<CoverField value="europe-alps" onChange={onChange} />);

    expect(screen.getByText('Alps')).toBeInTheDocument();
    await events.click(screen.getByRole('button', { name: 'Odebrat' }));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('neznámé id zobrazí jako bez fotky', () => {
    render(<CoverField value="removed-cover" onChange={() => undefined} />);
    expect(screen.getByText('Bez fotky')).toBeInTheDocument();
  });
});

describe('TripForm s fotkou', () => {
  it('pošle vybranou fotku s ostatními údaji', async () => {
    const onSubmit = vi.fn();
    const events = userEvent.setup();
    render(<TripForm onSubmit={onSubmit} onCancel={() => undefined} />);

    await events.type(screen.getByLabelText('Název'), 'Japonsko');
    await events.click(screen.getByRole('button', { name: 'Vybrat fotku' }));
    await events.click(screen.getByRole('button', { name: 'Tokyo' }));
    await events.click(screen.getByRole('button', { name: 'Vytvořit výlet' }));

    expect(onSubmit).toHaveBeenCalledOnce();
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: 'Japonsko',
      coverImage: 'asia-tokyo',
    });
  });

  it('při úpravě zachová původní fotku', async () => {
    const onSubmit = vi.fn();
    const events = userEvent.setup();
    render(
      <TripForm
        mode="edit"
        defaultValues={{ title: 'Alpy', coverImage: 'europe-alps' }}
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />,
    );

    await events.click(screen.getByRole('button', { name: 'Uložit výlet' }));

    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({ coverImage: 'europe-alps' });
  });
});
