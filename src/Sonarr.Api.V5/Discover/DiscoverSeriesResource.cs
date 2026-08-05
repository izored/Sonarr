using NzbDrone.Core.Discover;

namespace Sonarr.Api.V5.Discover;

public class DiscoverSeriesResource
{
    public string? Title { get; set; }
    public int? Year { get; set; }
    public string? Overview { get; set; }
    public int TvdbId { get; set; }
    public int TmdbId { get; set; }
    public string? ImdbId { get; set; }
    public double? Rating { get; set; }
    public int? Votes { get; set; }
    public List<string>? Genres { get; set; }
    public string? Network { get; set; }
    public string? Status { get; set; }
    public int? Runtime { get; set; }
    public int? Watchers { get; set; }
    public int? ListCount { get; set; }
}

public class DiscoverPosterResource
{
    public string? Poster { get; set; }
}

public static class DiscoverSeriesResourceMapper
{
    public static DiscoverSeriesResource MapToResource(this DiscoverSeries model)
    {
        return new DiscoverSeriesResource
        {
            Title = model.Title,
            Year = model.Year,
            Overview = model.Overview,
            TvdbId = model.TvdbId,
            TmdbId = model.TmdbId,
            ImdbId = model.ImdbId,
            Rating = model.Rating,
            Votes = model.Votes,
            Genres = model.Genres,
            Network = model.Network,
            Status = model.Status,
            Runtime = model.Runtime,
            Watchers = model.Watchers,
            ListCount = model.ListCount
        };
    }
}
