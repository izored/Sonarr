import classNames from 'classnames';
import React, { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from 'Components/Alert';
import LoadingIndicator from 'Components/Loading/LoadingIndicator';
import PageContent from 'Components/Page/PageContent';
import PageContentBody from 'Components/Page/PageContentBody';
import PageToolbar from 'Components/Page/Toolbar/PageToolbar';
import ToolbarItem from 'Components/Page/Toolbar/ToolbarItem';
import useApiQuery from 'Helpers/Hooks/useApiQuery';
import { kinds } from 'Helpers/Props';
import translate from 'Utilities/String/translate';
import styles from './Discover.module.css';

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
  poster?: string | null;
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

interface DiscoverPosterProps {
  title: string;
  poster?: string | null;
}

// A show without artwork, or whose image fails to load, gets a titled placeholder.
function DiscoverPoster({ title, poster }: DiscoverPosterProps) {
  const [hasError, setHasError] = useState(false);

  const handleError = useCallback(() => {
    setHasError(true);
  }, []);

  if (!poster || hasError) {
    return <div className={styles.posterPlaceholder}>{title}</div>;
  }

  return (
    <img
      className={styles.poster}
      src={poster}
      alt={title}
      loading="lazy"
      onError={handleError}
    />
  );
}

function Discover() {
  const navigate = useNavigate();
  const [activeList, setActiveList] = useState('trending');

  const {
    data: shows,
    isFetching,
    error,
  } = useApiQuery<DiscoverSeries[]>({
    path: '/discover',
    queryParams: { list: activeList, limit: 40 },
  });

  const { data: library } = useApiQuery<LibrarySeries[]>({ path: '/series' });

  const libraryTvdbIds = useMemo(
    () => new Set((library ?? []).map((s) => s.tvdbId)),
    [library]
  );

  const slugByTvdbId = useMemo(() => {
    const map = new Map<number, string>();
    (library ?? []).forEach((s) => map.set(s.tvdbId, s.titleSlug));
    return map;
  }, [library]);

  // Every show from the list is shown; one without a poster gets a placeholder.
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

  // Keeping the already-rendered grid during a background refetch avoids a
  // spinner flash.
  const isLoading = isFetching && !shows;

  return (
    <PageContent title={translate('Discover')}>
      <PageToolbar>
        {/* Pinned: the list tabs are the page's only control, never fold them into the overflow menu. */}
        <ToolbarItem id="discoverLists" pinned={true}>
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
        </ToolbarItem>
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
                    <DiscoverPoster title={show.title} poster={show.poster} />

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
