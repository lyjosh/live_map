import type { Point } from '../domain';
export type LiveMapProps = {
  center: Point | null; line: Point[]; bearing: number; pitch: number; zoom: number; follow: boolean;
  recenter: number; color: string; styleUrl: string; onMove: () => void; onError: (value: boolean) => void;
};
export const defaultCenter: [number, number] = [-122.422, 37.789];
