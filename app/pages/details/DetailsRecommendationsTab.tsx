import React from 'react';
import type { Series } from '../../types';
import SeriesCard from '../../components/SeriesCard';
import type { View } from '../../lib/navigation';

interface DetailsRecommendationsTabProps {
  recommendations: Series[];
  onNavigate: (view: View, data?: unknown) => void;
}

export const DetailsRecommendationsTab: React.FC<DetailsRecommendationsTabProps> = ({
  recommendations,
  onNavigate,
}) => {
  return (
    <div className="animate-fade-in grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
      {recommendations.map((item, index) => (
        <SeriesCard
          key={item.id}
          series={item}
          index={index}
          onClick={() => onNavigate('details', item.id)}
        />
      ))}
    </div>
  );
};

export default DetailsRecommendationsTab;
