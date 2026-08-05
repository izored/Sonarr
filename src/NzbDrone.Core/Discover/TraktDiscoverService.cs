using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;
using Newtonsoft.Json;
using NLog;
using NzbDrone.Common.Cache;
using NzbDrone.Common.Http;

namespace NzbDrone.Core.Discover
{
    public class TraktDiscoverService : IDiscoverService
    {
        // Sonarr's own public Trakt client id (same value already shipped for Trakt import lists).
        // The trending/popular/anticipated endpoints are public and only require a valid api key header.
        private const string TraktClientId = "d44ba57cab40c31eb3f797dcfccd203500796539125b333883ec1d94aa62ed4c";
        private const string TraktBaseUrl = "https://api.trakt.tv";
        private const string BrowserUserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36";

        private static readonly Regex OgImageRegex = new("<meta property=\"og:image\" content=\"([^\"]+)\"", RegexOptions.Compiled);
        private static readonly Regex TmdbPosterRegex = new(@"https://media\.themoviedb\.org/t/p/w\d+/[A-Za-z0-9]+\.(?:jpg|png)", RegexOptions.Compiled);
        private static readonly Regex TmdbImageHostRegex = new(@"(media|image)\.themoviedb\.org/t/p/", RegexOptions.Compiled);

        private readonly IHttpClient _httpClient;
        private readonly Logger _logger;
        private readonly ICached<List<DiscoverSeries>> _listCache;
        private readonly ICached<string> _posterCache;

        public TraktDiscoverService(IHttpClient httpClient, ICacheManager cacheManager, Logger logger)
        {
            _httpClient = httpClient;
            _logger = logger;
            _listCache = cacheManager.GetCache<List<DiscoverSeries>>(GetType(), "lists");
            _posterCache = cacheManager.GetCache<string>(GetType(), "posters");
        }

        public List<DiscoverSeries> GetDiscoverSeries(DiscoverListType listType, int limit)
        {
            var cacheKey = $"{listType}-{limit}";

            return _listCache.Get(cacheKey, () => FetchDiscoverSeries(listType, limit), TimeSpan.FromMinutes(30));
        }

        public string GetTmdbPoster(int tmdbId)
        {
            if (tmdbId <= 0)
            {
                return null;
            }

            return _posterCache.Get(tmdbId.ToString(), () => ResolveTmdbPoster(tmdbId), TimeSpan.FromHours(24));
        }

        private List<DiscoverSeries> FetchDiscoverSeries(DiscoverListType listType, int limit)
        {
            var resource = listType switch
            {
                DiscoverListType.Trending => "/shows/trending",
                DiscoverListType.Popular => "/shows/popular",
                DiscoverListType.Anticipated => "/shows/anticipated",
                DiscoverListType.Watched => "/shows/watched/weekly",
                _ => "/shows/trending"
            };

            var request = new HttpRequestBuilder(TraktBaseUrl + resource)
                .AddQueryParam("extended", "full")
                .AddQueryParam("limit", limit)
                .SetHeader("trakt-api-version", "2")
                .SetHeader("trakt-api-key", TraktClientId)
                .Accept(HttpAccept.Json)
                .Build();

            try
            {
                var response = _httpClient.Get(request);

                // /shows/popular returns bare show objects; the other lists wrap the show.
                if (listType == DiscoverListType.Popular)
                {
                    var shows = JsonConvert.DeserializeObject<List<DiscoverTraktShow>>(response.Content) ?? new List<DiscoverTraktShow>();
                    return shows.Select(s => MapShow(s, null, null)).Where(s => s != null).ToList();
                }

                var wrapped = JsonConvert.DeserializeObject<List<DiscoverTraktResponse>>(response.Content) ?? new List<DiscoverTraktResponse>();
                return wrapped.Select(w => MapShow(w.Show, w.Watchers ?? w.WatcherCount, w.ListCount)).Where(s => s != null).ToList();
            }
            catch (Exception ex)
            {
                _logger.Warn(ex, "Failed to fetch Trakt discover list {0}", listType);
                return new List<DiscoverSeries>();
            }
        }

        private static DiscoverSeries MapShow(DiscoverTraktShow show, int? watchers, int? listCount)
        {
            if (show?.Ids == null)
            {
                return null;
            }

            return new DiscoverSeries
            {
                Title = show.Title,
                Year = show.Year,
                Overview = show.Overview,
                TvdbId = show.Ids.Tvdb ?? 0,
                TmdbId = show.Ids.Tmdb ?? 0,
                ImdbId = show.Ids.Imdb,
                Rating = show.Rating,
                Votes = show.Votes,
                Genres = show.Genres ?? new List<string>(),
                Network = show.Network,
                Status = show.Status,
                Runtime = show.Runtime,
                Watchers = watchers,
                ListCount = listCount
            };
        }

        private string ResolveTmdbPoster(int tmdbId)
        {
            try
            {
                // TMDb redirects /tv/{id} to /tv/{id}-{slug}, so auto-redirect must be enabled.
                var content = FetchTmdbPage($"https://www.themoviedb.org/tv/{tmdbId}");

                var ogMatch = OgImageRegex.Match(content);
                if (ogMatch.Success && TmdbImageHostRegex.IsMatch(ogMatch.Groups[1].Value))
                {
                    return ogMatch.Groups[1].Value;
                }

                var postersContent = FetchTmdbPage($"https://www.themoviedb.org/tv/{tmdbId}/images/posters");

                var posterMatch = TmdbPosterRegex.Match(postersContent);
                if (posterMatch.Success)
                {
                    return posterMatch.Value;
                }
            }
            catch (Exception ex)
            {
                _logger.Debug(ex, "TMDb poster lookup failed for tmdbId {0}", tmdbId);
            }

            return null;
        }

        private string FetchTmdbPage(string url)
        {
            var request = new HttpRequestBuilder(url)
                .SetHeader("User-Agent", BrowserUserAgent)
                .Build();

            request.AllowAutoRedirect = true;

            return _httpClient.Get(request).Content;
        }
    }
}
