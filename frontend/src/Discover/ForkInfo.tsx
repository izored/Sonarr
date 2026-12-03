import React from 'react';
import DescriptionListItemDescription from 'Components/DescriptionList/DescriptionListItemDescription';
import DescriptionListItemTitle from 'Components/DescriptionList/DescriptionListItemTitle';
import Link from 'Components/Link/Link';
import translate from 'Utilities/String/translate';

// Fork rows shown at the top of System > Status > More Info. They live in a
// fork-only file so the upstream MoreInfo.tsx carries a one-line insertion.
function ForkInfo() {
  return (
    <>
      <DescriptionListItemTitle>
        {translate('ForkInfoFork')}
      </DescriptionListItemTitle>
      <DescriptionListItemDescription>
        <Link to="https://github.com/izored/Sonarr">
          github.com/izored/Sonarr
        </Link>
        {` ${translate('ForkInfoBy')} `}
        <Link to="https://github.com/izored">izored</Link>
      </DescriptionListItemDescription>

      <DescriptionListItemTitle>
        {translate('ForkInfoWhy')}
      </DescriptionListItemTitle>
      <DescriptionListItemDescription>
        {translate('ForkInfoReason')}
      </DescriptionListItemDescription>
    </>
  );
}

export default ForkInfo;
