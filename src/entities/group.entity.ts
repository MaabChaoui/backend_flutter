import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import Model from './model.entity';
import { Tournament } from './tournament.entity';
import { GroupEnumType } from './player.entity';

@Entity('groups')
export class Group extends Model {
  @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tournament_id' })
  tournament: Tournament;

  @Column()
  tournament_id: string;

  @Column({
    type: 'enum',
    enum: GroupEnumType,
  })
  name: GroupEnumType;

  @Column('simple-array')
  player_ids: string[];

  // JSON column to store standings
  @Column({
    type: 'jsonb',
    default: [],
  })
  standings: Array<{
    player_id: string;
    position: number;
    points: number;
    goal_difference: number;
    goals_for: number;
    goals_against: number;
    matches_played: number;
    wins: number;
    draws: number;
    losses: number;
  }>;

  // Methods
  updateStandings(players: Array<{
    id: string;
    points: number;
    goal_difference: number;
    goals_for: number;
    goals_against: number;
    matches_played: number;
    wins: number;
    draws: number;
    losses: number;
  }>) {
    // Sort players by points (desc), then goal difference (desc), then goals for (desc)
    const sortedPlayers = players.sort((a, b) => {
      if (a.points !== b.points) {
        return b.points - a.points;
      }
      if (a.goal_difference !== b.goal_difference) {
        return b.goal_difference - a.goal_difference;
      }
      return b.goals_for - a.goals_for;
    });

    this.standings = sortedPlayers.map((player, index) => ({
      player_id: player.id,
      position: index + 1,
      points: player.points,
      goal_difference: player.goal_difference,
      goals_for: player.goals_for,
      goals_against: player.goals_against,
      matches_played: player.matches_played,
      wins: player.wins,
      draws: player.draws,
      losses: player.losses,
    }));
  }

  // Get qualified players (top 2 from each group)
  getQualifiedPlayers(): string[] {
    return this.standings
      .slice(0, 2) // Top 2 players
      .map(standing => standing.player_id);
  }

  // Get group winner (1st place)
  getGroupWinner(): string | null {
    return this.standings.length > 0 ? this.standings[0].player_id : null;
  }

  // Get group runner-up (2nd place)
  getGroupRunnerUp(): string | null {
    return this.standings.length > 1 ? this.standings[1].player_id : null;
  }
}

// import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
// import Model from './model.entity';
// import { Tournament } from './tournament.entity';
// import { GroupEnumType } from './player.entity';

// @Entity('groups')
// export class Group extends Model {
//   @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
//   @JoinColumn({ name: 'tournament_id' })
//   tournament: Tournament;

//   @Column()
//   tournament_id: string;

//   @Column({
//     type: 'enum',
//     enum: GroupEnumType,
//   })
//   name: GroupEnumType;

//   @Column('simple-array')
//   player_ids: string[];

//   // JSON column to store standings
//   @Column({
//     type: 'jsonb',
//     default: [],
//   })
//   standings: Array<{
//     player_id: string;
//     position: number;
//     points: number;
//     goal_difference: number;
//     goals_for: number;
//     goals_against: number;
//     matches_played: number;
//     wins: number;
//     draws: number;
//     losses: number;
//   }>;

//   // Indexes for performance
//   @Index(['tournament_id', 'name'])
//   tournament_name_index: void;

//   // Methods
//   updateStandings(players: Array<{
//     id: string;
//     points: number;
//     goal_difference: number;
//     goals_for: number;
//     goals_against: number;
//     matches_played: number;
//     wins: number;
//     draws: number;
//     losses: number;
//   }>) {
//     // Sort players by points (desc), then goal difference (desc), then goals for (desc)
//     const sortedPlayers = players.sort((a, b) => {
//       if (a.points !== b.points) {
//         return b.points - a.points;
//       }
//       if (a.goal_difference !== b.goal_difference) {
//         return b.goal_difference - a.goal_difference;
//       }
//       return b.goals_for - a.goals_for;
//     });

//     this.standings = sortedPlayers.map((player, index) => ({
//       player_id: player.id,
//       position: index + 1,
//       points: player.points,
//       goal_difference: player.goal_difference,
//       goals_for: player.goals_for,
//       goals_against: player.goals_against,
//       matches_played: player.matches_played,
//       wins: player.wins,
//       draws: player.draws,
//       losses: player.losses,
//     }));
//   }

//   // Get qualified players (top 2 from each group)
//   getQualifiedPlayers(): string[] {
//     return this.standings
//       .slice(0, 2) // Top 2 players
//       .map(standing => standing.player_id);
//   }

//   // Get group winner (1st place)
//   getGroupWinner(): string | null {
//     return this.standings.length > 0 ? this.standings[0].player_id : null;
//   }

//   // Get group runner-up (2nd place)
//   getGroupRunnerUp(): string | null {
//     return this.standings.length > 1 ? this.standings[1].player_id : null;
//   }
// }