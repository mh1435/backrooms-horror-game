import { Vector2, Vector3 } from 'three';

type Direction = 'n' | 'e' | 's' | 'w';

interface MazeCell {
  x: number;
  y: number;
  walls: Record<Direction, boolean>;
  visited: boolean;
}

const DIRS: Array<{
  key: Direction;
  dx: number;
  dy: number;
  opposite: Direction;
}> = [
  { key: 'n', dx: 0, dy: -1, opposite: 's' },
  { key: 'e', dx: 1, dy: 0, opposite: 'w' },
  { key: 's', dx: 0, dy: 1, opposite: 'n' },
  { key: 'w', dx: -1, dy: 0, opposite: 'e' },
];

export class Maze {
  readonly cols: number;
  readonly rows: number;
  readonly cellSize: number;
  readonly cells: MazeCell[][];

  constructor(cols: number, rows: number, cellSize: number) {
    this.cols = cols;
    this.rows = rows;
    this.cellSize = cellSize;
    this.cells = Array.from({ length: rows }, (_, y) =>
      Array.from({ length: cols }, (_, x) => ({
        x,
        y,
        visited: false,
        walls: {
          n: true,
          e: true,
          s: true,
          w: true,
        },
      })),
    );

    this.generate();
  }

  private generate(loopChance = 0.13) {
    const stack: MazeCell[] = [];
    const start = this.cells[0][0];
    start.visited = true;
    stack.push(start);

    while (stack.length) {
      const current = stack[stack.length - 1];
      const neighbors = DIRS.map((dir) => ({
        dir,
        cell: this.getCell(current.x + dir.dx, current.y + dir.dy),
      })).filter((entry) => entry.cell && !entry.cell.visited) as Array<{
        dir: (typeof DIRS)[number];
        cell: MazeCell;
      }>;

      if (!neighbors.length) {
        stack.pop();
        continue;
      }

      const next = neighbors[Math.floor(Math.random() * neighbors.length)];
      current.walls[next.dir.key] = false;
      next.cell.walls[next.dir.opposite] = false;
      next.cell.visited = true;
      stack.push(next.cell);
    }

    for (let y = 0; y < this.rows; y += 1) {
      for (let x = 0; x < this.cols; x += 1) {
        const cell = this.cells[y][x];
        if (Math.random() > loopChance) {
          continue;
        }

        const candidates = DIRS.filter((dir) => {
          const neighbor = this.getCell(x + dir.dx, y + dir.dy);
          return neighbor && cell.walls[dir.key];
        });

        if (!candidates.length) {
          continue;
        }

        const dir = candidates[Math.floor(Math.random() * candidates.length)];
        const neighbor = this.getCell(x + dir.dx, y + dir.dy);
        if (!neighbor) {
          continue;
        }

        cell.walls[dir.key] = false;
        neighbor.walls[dir.opposite] = false;
      }
    }
  }

  getCell(x: number, y: number) {
    return this.cells[y]?.[x] ?? null;
  }

  toWorld(cellX: number, cellY: number, y = 0): Vector3 {
    const originX = -(this.cols * this.cellSize) / 2;
    const originZ = -(this.rows * this.cellSize) / 2;
    return new Vector3(
      originX + cellX * this.cellSize + this.cellSize / 2,
      y,
      originZ + cellY * this.cellSize + this.cellSize / 2,
    );
  }

  worldToCell(position: Vector3 | Vector2) {
    const originX = -(this.cols * this.cellSize) / 2;
    const originZ = -(this.rows * this.cellSize) / 2;
    const x = Math.floor((position.x - originX) / this.cellSize);
    const y = Math.floor((position.y - originZ) / this.cellSize);
    return {
      x: Math.max(0, Math.min(this.cols - 1, x)),
      y: Math.max(0, Math.min(this.rows - 1, y)),
    };
  }

  getRandomCell(minDistanceFrom?: Vector3): MazeCell {
    let choice = this.cells[0][0];
    let attempts = 0;

    while (attempts < 1000) {
      const x = Math.floor(Math.random() * this.cols);
      const y = Math.floor(Math.random() * this.rows);
      const candidate = this.cells[y][x];
      if (!minDistanceFrom) {
        return candidate;
      }

      const world = this.toWorld(candidate.x, candidate.y);
      if (world.distanceTo(minDistanceFrom) >= this.cellSize * 4) {
        return candidate;
      }
      choice = candidate;
      attempts += 1;
    }

    return choice;
  }

  getAccessibleNeighbors(x: number, y: number) {
    const cell = this.getCell(x, y);
    if (!cell) {
      return [];
    }

    return DIRS.flatMap((dir) => {
      if (cell.walls[dir.key]) {
        return [];
      }

      const neighbor = this.getCell(x + dir.dx, y + dir.dy);
      if (!neighbor) {
        return [];
      }

      return [neighbor];
    });
  }

  hasLineOfSight(from: Vector3, to: Vector3): boolean {
    const samples = Math.ceil(from.distanceTo(to) / (this.cellSize * 0.2));
    for (let i = 1; i < samples; i += 1) {
      const t = i / samples;
      const probe = new Vector3().lerpVectors(from, to, t);
      const offset = new Vector2(probe.x, probe.z);
      const cellCoord = this.worldToCell(offset);
      const cell = this.getCell(cellCoord.x, cellCoord.y);
      if (!cell) {
        return false;
      }
    }

    const fromCell = this.worldToCell(new Vector2(from.x, from.z));
    const toCell = this.worldToCell(new Vector2(to.x, to.z));
    const path = this.findPath(fromCell, toCell, 150);
    return path.length > 0 && path.length * this.cellSize <= from.distanceTo(to) + this.cellSize * 1.5;
  }

  findPath(
    from: { x: number; y: number },
    to: { x: number; y: number },
    maxIterations = 400,
  ) {
    const startKey = `${from.x},${from.y}`;
    const endKey = `${to.x},${to.y}`;
    const frontier = [startKey];
    const cameFrom = new Map<string, string | null>([[startKey, null]]);
    let iterations = 0;

    while (frontier.length && iterations < maxIterations) {
      iterations += 1;
      frontier.sort((a, b) => this.scoreKey(a, to) - this.scoreKey(b, to));
      const current = frontier.shift()!;
      if (current === endKey) {
        break;
      }

      const [x, y] = current.split(',').map(Number);
      for (const neighbor of this.getAccessibleNeighbors(x, y)) {
        const neighborKey = `${neighbor.x},${neighbor.y}`;
        if (cameFrom.has(neighborKey)) {
          continue;
        }
        frontier.push(neighborKey);
        cameFrom.set(neighborKey, current);
      }
    }

    if (!cameFrom.has(endKey)) {
      return [];
    }

    const path: Array<{ x: number; y: number }> = [];
    let current: string | null = endKey;
    while (current) {
      const [x, y] = current.split(',').map(Number);
      path.push({ x, y });
      current = cameFrom.get(current) ?? null;
    }

    path.reverse();
    return path;
  }

  private scoreKey(key: string, target: { x: number; y: number }) {
    const [x, y] = key.split(',').map(Number);
    return Math.abs(target.x - x) + Math.abs(target.y - y);
  }
}
