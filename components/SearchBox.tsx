'use client';

// Busca com lista de sugestões acessível (padrão combobox do WAI-ARIA):
// setas navegam, Enter escolhe, Esc fecha.
import { useId, useState } from 'react';
import { type GraphIndex, searchCharacters } from '@/lib/queries';

type Props = { ix: GraphIndex; onSelect: (id: string) => void };

export default function SearchBox({ ix, onSelect }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = searchCharacters(ix, query);
  const showList = open && query.trim().length > 0;

  const choose = (id: string) => {
    onSelect(id);
    setQuery('');
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (results.length) setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length);
    } else if (e.key === 'Enter' && results[active]) {
      e.preventDefault();
      choose(results[active].character.id);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className="relative w-full">
      <label htmlFor="search" className="sr-only">
        Buscar personagem
      </label>
      <input
        id="search"
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder="Buscar personagem ou ator do crédito…"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-11 w-full rounded-lg border-2 border-ink bg-paper px-3 text-base text-ink placeholder:text-muted"
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-lg border-2 border-ink bg-paper text-ink shadow-[4px_4px_0_#141414]"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-muted">Nenhum personagem encontrado.</li>
          ) : (
            results.map(({ character, via }, i) => (
              <li
                key={character.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown antes do blur do input, para o clique não se perder
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(character.id);
                }}
                onMouseEnter={() => setActive(i)}
                className={`flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 ${i === active ? 'bg-gold' : ''}`}
              >
                <span>
                  <span className="font-cond text-lg font-bold">{character.name}</span>
                  {via && <span className="ml-2 text-sm text-muted">“{via}”</span>}
                </span>
                <span className="shrink-0 text-sm text-muted">
                  {character.works.length} {character.works.length === 1 ? 'filme' : 'filmes'}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
