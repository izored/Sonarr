using System;
using System.Collections.Generic;
using System.Linq;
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

        private readonly IHttpClient _httpClient;
        private readonly Logger _logger;
        private readonly ICached<List<DiscoverSeries>> _listCache;

        public TraktDiscoverService(IHttpClient httpClient, ICacheManager cacheManager, Logger logger)
        {
            _httpClient = httpClient;
            _logger = logger;
            _listCache = cacheManager.GetCache<List<DiscoverSeries>>(GetType(), "lists");
        }

        public List<DiscoverSeries> GetDiscoverSeries(DiscoverListType listType, int limit)
        {
            var cacheKey = $"{listType}-{limit}";

            return _listCache.Get(cacheKey, () => FetchDiscoverSeries(listType, limit), TimeSpan.FromMinutes(30));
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

            // "images" makes Trakt return poster URLs with the list, so no per-show lookup is needed.
            // (Posters used to be scraped from TMDb's website, which now sits behind a bot challenge.)
            var request = new HttpRequestBuilder(TraktBaseUrl + resource)
                .AddQueryParam("extended", "full,images")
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
                Poster = ToAbsoluteUrl(show.Images?.Poster?.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p))),
                Watchers = watchers,
                ListCount = listCount
            };
        }

        private static string ToAbsoluteUrl(string url)
        {
            if (string.IsNullOrWhiteSpace(url))
            {
                return null;
            }

            return url.StartsWith("http", StringComparison.OrdinalIgnoreCase) ? url : "https://" + url;
        }
    }
}
