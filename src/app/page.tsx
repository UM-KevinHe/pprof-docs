import Link from 'next/link';
import { FunnelHero } from '@/components/FunnelHero';
import { Tex } from '@/components/Tex';

export default function Home() {
  return (
    <>
      <div className="hero">
        <div className="wrap">
          <div className="hero-top">
            <h1><span className="line">Is this provider different,</span><span className="line">or just small?</span></h1>
            <div>
              <p className="lede">pprof (provider profiling) compares health care providers on patient outcomes after adjusting for the patients they treat. It fits models with one effect per provider, turns each effect into a standardized measure, and tests every provider against a reference, in R, Python and Spark.</p>
              <div className="ctas" style={{ marginTop: 22 }}>
                <Link className="btn primary" href="/learn/probability-to-provider-effect/">Learn the ideas</Link>
                <Link className="btn secondary" href="/models/">Browse models</Link>
              </div>
            </div>
          </div>
          <FunnelHero />
        </div>
      </div>
      <section className="band" aria-labelledby="predictor-title">
        <div className="wrap">
          <div className="band-head">
            <h2 id="predictor-title">Every measure starts from one linear predictor</h2>
            <p>The outcome chooses the model through which it acts: logistic for a binary outcome, linear for a continuous one, proportional hazards for a time to event.</p>
          </div>
          <div className="predictor">
            <p className="big"><Tex tex={'\\eta_{ij} = \\gamma_i + Z_{ij}^{\\top}\\beta'} /></p>
            <div className="anno gamma"><b>The provider effect</b>Everything about provider <i>i</i> that the risk factors do not explain. The measure reports it, and every test is a test of it.</div>
            <div className="anno zb"><b>The case mix</b>The risk factors of patient <i>j</i> and their coefficients, shared by all providers.</div>
            <div className="anno"><b>Thousands at once</b>Each patient belongs to one provider, so the provider effects can be estimated one provider at a time.</div>
          </div>
        </div>
      </section>
      <section className="band" aria-labelledby="start-title">
        <div className="wrap">
          <div className="band-head"><h2 id="start-title">Start where you are</h2><p>The same model is explained at five depths: the idea, the mathematics, the computation, the code and the evidence.</p></div>
          <div className="start">
            <Link href="/models/cox/"><span className="t">A model, end to end</span><span className="d">The Cox model from risk sets to the evidence that its numbers are right.</span></Link>
            <Link href="/learn/"><span className="t">Understand the ideas</span><span className="d">Interactive lessons, from a probability curve to the funnel plot.</span></Link>
            <Link href="/packages/"><span className="t">Look up an API</span><span className="d">Signatures and parameters generated from each package&rsquo;s source.</span></Link>
            <Link href="/validation/"><span className="t">Check the evidence</span><span className="d">Tolerance classes and reference values, read from the test fixtures.</span></Link>
          </div>
        </div>
      </section>
    </>
  );
}
