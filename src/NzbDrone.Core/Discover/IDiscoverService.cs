using System.Collections.Generic;

namespace NzbDrone.Core.Discover
{
    public interface IDiscoverService
    {
        List<DiscoverSeries> GetDiscoverSeries(DiscoverListType listType, int limit);
        string GetTmdbPoster(int tmdbId);
    }
}
