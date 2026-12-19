'use client';

// Busca no estilo paleta de comandos, com lista de sugestões acessível
// (padrão combobox do WAI-ARIA): setas navegam, Enter escolhe, Esc fecha.
import { useId, useState } from 'react';
import { type GraphIndex, searchCharacters } from '@/lib/queries';

type Props = { ix: GraphIndex; onSelect: (id: string) => void; ref?: React.Ref<HTMLInputElement> };

export default function SearchBox({ ix, onSelect, ref }: Props) {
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
      e.currentTarget.blur();
    }
  };

  return (
    <div className="relative w-full">
      <label htmlFor="search" className="sr-only">
        Buscar personagem
      </label>
      <div className="glass flex h-11 items-center gap-2 rounded-xl px-3 focus-within:border-quiet">
        <svg viewBox="0 0 24 24" className="size-4 shrink-0 text-quiet" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          ref={ref}
          id="search"
          type="text"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Buscar personagem ou nome do crédito"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-text outline-none placeholder:text-quiet md:text-sm"
        />
        <kbd className="hidden rounded-md border border-line px-1.5 font-mono text-[11px] text-quiet sm:block">/</kbd>
      </div>
      {showList && (
        <ul id={listId} role="listbox" className="glass absolute top-full right-0 left-0 z-20 mt-2 overflow-hidden rounded-xl p-1 shadow-2xl shadow-black/50">
          {results.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-quiet">Nenhum personagem encontrado.</li>
          ) : (
            results.map(({ character, via }, idx) => (
              <li
                key={character.id}
                id={`${listId}-${idx}`}
                role="option"
                aria-selected={idx === active}
                // mousedown antes do blur do input, para o clique não se perder
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(character.id);
                }}
                onMouseEnter={() => setActive(idx)}
                className={`flex cursor-pointer items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-sm ${idx === active ? 'bg-raised' : ''}`}
              >
                <span className="min-w-0 truncate">
                  <span className="text-text">{character.name}</span>
                  {via && <span className="ml-2 text-quiet">{via}</span>}
                </span>
                <span className="shrink-0 font-mono text-xs text-quiet">{character.works.length} filmes</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

