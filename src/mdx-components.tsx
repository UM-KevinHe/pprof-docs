import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';
import type { AnchorHTMLAttributes, TableHTMLAttributes } from 'react';
import { CodeTabs } from '@/components/CodeTabs';
import { ArrowheadCost } from '@/components/ArrowheadCost';
import { BacktrackLadder } from '@/components/BacktrackLadder';
import { BlockAscentPath } from '@/components/BlockAscentPath';
import { BlockElimination } from '@/components/BlockElimination';
import { CoordinatePath } from '@/components/CoordinatePath';
import { ClusteredFlagRates } from '@/components/ClusteredFlagRates';
import { NewtonHalving } from '@/components/NewtonHalving';
import { EmpiricalNullBands } from '@/components/EmpiricalNullBands';
import { FirthPenalty } from '@/components/FirthPenalty';
import { FrailtyPosterior } from '@/components/FrailtyPosterior';
import { FlagRateByExpected } from '@/components/FlagRateByExpected';
import { ParityBudget } from '@/components/ParityBudget';
import { PoissonBinomialExplorer } from '@/components/PoissonBinomialExplorer';
import { LaplaceIntegrand } from '@/components/LaplaceIntegrand';
import { OnePassDigits } from '@/components/OnePassDigits';
import { WithinSlope } from '@/components/WithinSlope';
import { PoissonMidP } from '@/components/PoissonMidP';
import { ProviderTestTrinity } from '@/components/ProviderTestTrinity';
import { SourceTable } from '@/components/SourceTable';
import { SourceLinks } from '@/components/SourceLinks';
import { Depth, Section } from '@/components/Depth';
import { LogisticLab } from '@/components/LogisticLab';
import { ObservedExpected } from '@/components/ObservedExpected';
import { ProviderMultiples } from '@/components/ProviderMultiples';
import { Quiz } from '@/components/Quiz';
import { SizeSpread } from '@/components/SizeSpread';
import { CaseMixSlopes } from '@/components/CaseMixSlopes';
import { HiddenVariationFunnel } from '@/components/HiddenVariationFunnel';
import { RobustNullFit } from '@/components/RobustNullFit';
import { ShrinkagePlot } from '@/components/ShrinkagePlot';
import { PatientByPatient } from '@/components/PatientByPatient';
import { TestsBySize } from '@/components/TestsBySize';
import { Equation } from '@/components/Equation';
import { Figure } from '@/components/Figure';
import { Note } from '@/components/Note';
import { ParityDigits } from '@/components/ParityDigits';
import { PrecisionFromFixtures } from '@/components/PrecisionFromFixtures';
import { RiskSets } from '@/components/RiskSets';
import { RiskSetSweep } from '@/components/RiskSetSweep';
import { FollowUpTime } from '@/components/FollowUpTime';
import { HazardCurves } from '@/components/HazardCurves';
import { HazardRatioLab } from '@/components/HazardRatioLab';
import { SharedDeaths } from '@/components/SharedDeaths';
import { SmrFunnel } from '@/components/SmrFunnel';
import { ReplayFacility } from '@/components/ReplayFacility';
import { SmrLimits } from '@/components/SmrLimits';
import { FrailtyShrinkage } from '@/components/FrailtyShrinkage';
import { EffectAndCount } from '@/components/EffectAndCount';
import { BorrowedStrength } from '@/components/BorrowedStrength';
import { ProviderIntercept } from '@/components/ProviderIntercept';
import { WhosePatients } from '@/components/WhosePatients';
import { FlagsAgainstReference } from '@/components/FlagsAgainstReference';
import { RecurrentReplay } from '@/components/RecurrentReplay';
import { DispersionFunnel } from '@/components/DispersionFunnel';
import { ObservedTrue } from '@/components/ObservedTrue';
import { SplitHalf } from '@/components/SplitHalf';
import { RowsOrPatients } from '@/components/RowsOrPatients';
import { FrailtyVariance } from '@/components/FrailtyVariance';
import { FrailtyParity } from '@/components/FrailtyParity';
import { SelectionPath } from '@/components/SelectionPath';
import { PenalizedParity } from '@/components/PenalizedParity';
import { NullsBySize } from '@/components/NullsBySize';
import { ReferenceParity } from '@/components/ReferenceParity';
import { ReliabilityBySize } from '@/components/ReliabilityBySize';
import { ReliabilityParity } from '@/components/ReliabilityParity';

function A({ href = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return href.startsWith('/') ? <Link href={href} {...props} /> : <a href={href} {...props} />;
}
/** A Markdown table, in a box that scrolls sideways when its columns cannot fit a phone's width. */
function Table(props: TableHTMLAttributes<HTMLTableElement>) {
  return <div className="table-scroll"><table {...props} /></div>;
}

export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...components, a: A, table: Table, ArrowheadCost, BacktrackLadder, BlockAscentPath, BlockElimination, ClusteredFlagRates, CoordinatePath, EmpiricalNullBands, FirthPenalty, FrailtyPosterior, FlagRateByExpected, NewtonHalving, CodeTabs, ParityBudget, PoissonBinomialExplorer, PoissonMidP, OnePassDigits, WithinSlope, LaplaceIntegrand, ProviderTestTrinity, SourceLinks, SourceTable, Depth, Equation, Figure, LogisticLab, Note, ObservedExpected, CaseMixSlopes, HiddenVariationFunnel, RobustNullFit, ShrinkagePlot, PatientByPatient, TestsBySize,
    ParityDigits, PrecisionFromFixtures, ProviderMultiples, Quiz, RiskSets, RiskSetSweep, Section, SizeSpread,
    FollowUpTime, HazardCurves, HazardRatioLab, SharedDeaths, SmrFunnel, ReplayFacility, SmrLimits, FrailtyShrinkage, RecurrentReplay, DispersionFunnel, ObservedTrue, SplitHalf, RowsOrPatients, EffectAndCount, BorrowedStrength, ProviderIntercept, WhosePatients, FlagsAgainstReference, FrailtyVariance, FrailtyParity, SelectionPath, PenalizedParity, NullsBySize, ReferenceParity, ReliabilityBySize, ReliabilityParity,
  };
}
