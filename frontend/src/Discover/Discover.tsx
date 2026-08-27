import classNames from 'classnames';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from 'Components/Alert';
import LoadingIndicator from 'Components/Loading/LoadingIndicator';
import PageContent from 'Components/Page/PageContent';
import PageContentBody from 'Components/Page/PageContentBody';
import PageToolbar from 'Components/Page/Toolbar/PageToolbar';
import PageToolbarSection from 'Components/Page/Toolbar/PageToolbarSection';
import useApiQuery from 'Helpers/Hooks/useApiQuery';
import { kinds } from 'Helpers/Props';
import fetchJson from 'Utilities/Fetch/fetchJson';
import getQueryPath from 'Utilities/Fetch/getQueryPath';
import translate from 'Utilities/String/translate';
import styles from './Discover.css';

interface DiscoverSeries {
  title: string;
  year?: number;
  overview?: string;
  tvdbId: number;
  tmdbId: number;
  imdbId?: string;
  rating?: number;
  votes?: number;
  genres?: string[];
  network?: string;
  status?: string;
  runtime?: number;
  watchers?: number;
  listCount?: number;
}

interface LibrarySeries {
  tvdbId: number;
  titleSlug: string;
}

const TABS: { key: string; label: string }[] = [
  { key: 'trending', label: 'Trending' },
  { key: 'popular', label: 'Popular' },
  { key: 'anticipated', label: 'Anticipated' },
  { key: 'watched', label: 'MostWatched' },
];

// Poster lookups go out to TMDB one show at a time and an individual show can
// stall for a minute. Cap each one so a single straggler cannot hold up the
// rest of the grid; a show that times out simply renders without a poster.
const POSTER_TIMEOUT = 8000;

async function resolvePosters(
  shows: readonly DiscoverSeries[],
  onResolved: (tmdbId: number, poster: string | null) => void
): Promise<void> {
  const queue = [...shows];

  const worker = async () => {
    while (queue.length) {
      const show = queue.shift();

      if (!show) {
        break;
      }

      if (!show.tmdbId) {
        continue;
      }

      try {
        const res = await fetchJson<{ poster: string | null }, unknown>({
          path: `${getQueryPath('/discover/poster')}?tmdbId=${show.tmdbId}`,
          headers: { 'X-Api-Key': window.Sonarr.apiKey },
          timeout: POSTER_TIMEOUT,
        });

        onResolved(show.tmdbId, res.poster ?? null);
      } catch {
        onResolved(show.tmdbId, null);
      }
    }
  };

  await Promise.all(Array.from({ length: 6 }, worker));
}

function Discover() {
  const navigate = useNavigate();
  const [activeList, setActiveList] = useState('trending');
  const [posters, setPosters] = useState<Record<number, string | null>>({});

  const {
    data: shows,
    isFetching,
    error,
  } = useApiQuery<DiscoverSeries[]>({
    path: '/discover',
    queryParams: { list: activeList, limit: 40 },
  });

  const { data: library } = useApiQuery<LibrarySeries[]>({ path: '/series' });

  useEffect(() => {
    if (!shows) {
      return;
    }

    let cancelled = false;
    setPosters({});

    // Publish each poster as it arrives rather than awaiting the whole batch,
    // so the grid fills in progressively instead of blocking on the slowest.
    resolvePosters(shows, (tmdbId, poster) => {
      if (!cancelled) {
        setPosters((prev) => ({ ...prev, [tmdbId]: poster }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shows]);

  const libraryTvdbIds = useMemo(
    () => new Set((library ?? []).map((s) => s.tvdbId)),
    [library]
  );

  const slugByTvdbId = useMemo(() => {
    const map = new Map<number, string>();
    (library ?? []).forEach((s) => map.set(s.tvdbId, s.titleSlug));
    return map;
  }, [library]);

  // Every show from the list is shown. Filtering on a resolved poster used to
  // hide shows whose TMDB lookup failed or timed out, which emptied the grid
  // entirely when TMDB was unreachable.
  const visibleShows = shows ?? [];

  const handleCardPress = (show: DiscoverSeries) => {
    if (show.tvdbId && libraryTvdbIds.has(show.tvdbId)) {
      const slug = slugByTvdbId.get(show.tvdbId);

      if (slug) {
        navigate(`/series/${slug}`);
      }

      return;
    }

    navigate(`/add/new?term=${encodeURIComponent(show.title)}`);
  };

  // Only the list itself gates the grid; posters arrive afterwards. Keeping the
  // already-rendered grid during a background refetch avoids a spinner flash.
  const isLoading = isFetching && !shows;

  return (
    <PageContent title={translate('Discover')}>
      <PageToolbar>
        <PageToolbarSection>
          <div className={styles.tabs}>
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={classNames(
                  styles.tab,
                  activeList === tab.key && styles.activeTab
                )}
                onClick={() => setActiveList(tab.key)}
              >
                {translate(tab.label)}
              </button>
            ))}
          </div>
        </PageToolbarSection>
      </PageToolbar>

      <PageContentBody>
        {isLoading ? <LoadingIndicator /> : null}

        {!isLoading && error ? (
          <Alert kind={kinds.DANGER}>{translate('DiscoverLoadError')}</Alert>
        ) : null}

        {!isLoading && !error ? (
          <div className={styles.grid}>
            {visibleShows.map((show) => {
              const inLibrary =
                !!show.tvdbId && libraryTvdbIds.has(show.tvdbId);
              const metaParts = [show.year, show.network, show.status].filter(
                Boolean
              );

              return (
                <div
                  key={`${show.tvdbId}-${show.tmdbId}-${show.title}`}
                  className={classNames(
                    styles.card,
                    inLibrary && styles.inLibrary
                  )}
                  onClick={() => handleCardPress(show)}
                >
                  <div className={styles.posterWrap}>
                    {posters[show.tmdbId] ? (
                      <img
                        className={styles.poster}
                        src={posters[show.tmdbId] as string}
                        alt={show.title}
                        loading="lazy"
                      />
                    ) : (
                      <div className={styles.posterPlaceholder}>
                        {show.title}
                      </div>
                    )}

                    {inLibrary ? (
                      <div className={styles.badge}>
                        {translate('InLibrary')}
                      </div>
                    ) : null}

                    {show.rating ? (
                      <div className={styles.rating}>
                        {`★ ${show.rating.toFixed(1)}`}
                      </div>
                    ) : null}
                  </div>

                  <div className={styles.info}>
                    <div className={styles.title} title={show.title}>
                      {show.title}
                    </div>
                    <div className={styles.meta}>{metaParts.join(' · ')}</div>
                    <div className={styles.overview}>{show.overview}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </PageContentBody>
    </PageContent>
  );
}

export default Discover;
