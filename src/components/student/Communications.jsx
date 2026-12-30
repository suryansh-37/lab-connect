import React from 'react';
import CommunicationsHub from '../CommunicationsHub';

const Communications = ({ profileData }) => (
  <CommunicationsHub profileData={profileData} immersive={false} />
);

export default Communications;
