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

async function resolvePosters(
  shows: readonly DiscoverSeries[]
): Promise<Record<number, string | null>> {
  const result: Record<number, string | null> = {};
  const queue = [...shows];

  const worker = async () => {
    while (queue.length) {
      const show = queue.shift();

      if (!show) {
        break;
      }

      if (!show.tmdbId) {
        result[show.tmdbId] = null;
        continue;
      }

      try {
        const res = await fetchJson<{ poster: string | null }, unknown>({
          path: `${getQueryPath('/discover/poster')}?tmdbId=${show.tmdbId}`,
          headers: { 'X-Api-Key': window.Sonarr.apiKey },
        });

        result[show.tmdbId] = res.poster ?? null;
      } catch {
        result[show.tmdbId] = null;
      }
    }
  };

  await Promise.all(Array.from({ length: 6 }, worker));

  return result;
}

function Discover() {
  const navigate = useNavigate();
  const [activeList, setActiveList] = useState('trending');
  const [posters, setPosters] = useState<Record<number, string | null>>({});
  const [isResolvingPosters, setIsResolvingPosters] = useState(false);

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
    setIsResolvingPosters(true);
    setPosters({});

    resolvePosters(shows).then((map) => {
      if (!cancelled) {
        setPosters(map);
        setIsResolvingPosters(false);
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

  const visibleShows = useMemo(
    () => (shows ?? []).filter((s) => posters[s.tmdbId]),
    [shows, posters]
  );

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

  const isLoading = isFetching || isResolvingPosters;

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
                    <img
                      className={styles.poster}
                      src={posters[show.tmdbId] as string}
                      alt={show.title}
                      loading="lazy"
                    />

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
