"""Run through sky-preview-check.py --dashboard-only using isolated provider fixtures."""
import base64
from pathlib import Path

def check_dashboard(client, wait_for, origin, bootstrap):
    client.call('Page.addScriptToEvaluateOnNewDocument', {'source':bootstrap})
    client.call('Page.navigate', {'url':origin+'/index.html?dashboard-check'})
    wait_for(client,"typeof currentDashboardData !== 'undefined' && !!currentDashboardData?.weather && !currentDashboardData?.marinePending")
    assert client.evaluate('previewErrors.length===0'),client.evaluate('previewErrors')
    client.evaluate("document.getElementById('dashboardNavButton').click()")
    client.evaluate('''window.cleanupFixture = currentDashboardData;
        cleanupFixture.weather.solarIrradiance=420;
        cleanupFixture.airQuality={aqi:25,pm25:8,pm10:10,dust:2};
        cleanupFixture.airQualityFailed=false; cleanupFixture.airQualityPending=false;
        cleanupFixture.weather.weatherCode=45; cleanupFixture.weather.description='Fog';
        updateDashboard(cleanupFixture);''')
    assert client.evaluate("document.getElementById('dashboardIrradiance').textContent==='420 W/m²'")
    assert client.evaluate("document.getElementById('dashboardCoastalCondition').hidden")
    assert client.evaluate("document.getElementById('dashboardDaylight').textContent.includes('Daylight')")
    assert client.evaluate("!!document.getElementById('dashboardSunTransit') && !!document.getElementById('dashboardMoonTransit')")
    assert client.evaluate("!document.getElementById('refreshDetails').open && document.getElementById('dashboardRefreshTime').textContent.length===5")
    assert client.evaluate("!document.getElementById('liveSkyDetails').hidden && document.getElementById('alertsWidget').hidden")
    client.evaluate('''ipmaWarningsState.warnings=[{area:'LSB', level:'yellow', start:Date.now()-1000,end:Date.now()+3600000,hazard:'Vento',description:'Test warning details'}];
        renderIpmaWarnings(findBeach(appState.selectedBeachId)); document.getElementById('ipmaWarningBanner').click();''')
    assert client.evaluate("document.getElementById('ipmaWarningDialog').open && document.getElementById('ipmaWarningList').textContent.includes('Test warning details')")
    client.evaluate("document.getElementById('ipmaWarningDialog').close(); ipmaWarningsState.warnings=[]; renderIpmaWarnings(findBeach(appState.selectedBeachId))")
    assert client.evaluate("document.getElementById('alertsWidget').hidden")
    # Selected window determines dry collapse; missing probabilities must remain visible.
    client.evaluate('''const w=cleanupFixture.weather;
        for (const [field, values] of Object.entries(w.hourly)) if (field!=='time') w.hourly[field]=Array.from({length:72},(_,i)=>values[i%values.length]);
        w.hourly.time=Array.from({length:72},(_,i)=>new Date(Date.parse('2026-11-08T00:00Z')+i*3600000).toISOString().slice(0,16));
        w.hourly.is_day=w.hourly.time.map((_,i)=>i%24>=7 && i%24<18 ? 1:0);
        w.hourly.precipitation_probability=w.hourly.time.map(()=>0);
        w.hourly.rain=w.hourly.time.map(()=>0);w.hourly.showers=w.hourly.time.map(()=>0);
        dashboardChartStart=forecastCivilDay(forecastSampleTime(w.hourly.time[0],w.utcOffsetSeconds));
        const card=document.getElementById('rainChartPlot').closest('details'); delete card.dataset.window;
        renderDashboardCharts();''')
    assert client.evaluate("!document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("document.getElementById('rainChartPlot').closest('details').querySelector('summary').click();renderDashboardCharts()")
    assert client.evaluate("document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("cleanupFixture.weather.hourly.precipitation_probability.fill(null);delete document.getElementById('rainChartPlot').closest('details').dataset.window;delete document.getElementById('rainChartPlot').closest('details').dataset.manual;renderDashboardCharts()")
    assert client.evaluate("document.getElementById('rainChartPlot').closest('details').open")
    client.evaluate("document.getElementById('forecastChartDaysBottom').value='3';document.getElementById('forecastChartDaysBottom').dispatchEvent(new Event('change'))")
    assert client.evaluate("document.getElementById('forecastChartDays').value==='3'")
    assert client.evaluate("Array.from(getForecastChartConditions({utcOffsetSeconds:0,hourly:{time:['2026-11-08T00:00'],weather_code:[0],is_day:[0]}},Date.parse('2026-11-08'),Date.parse('2026-11-11')).values())[0].icon==='☀'")
    client.evaluate("appState.settings.fontSize='extra-large';applyTextSize()")
    assert client.evaluate("appState.settings.fontSize===18")
    assert client.evaluate("document.querySelectorAll('.forecast-night').length>0")
    assert client.evaluate("!document.getElementById('forecastChartRange').getClientRects().length")
    assert client.evaluate("(()=>{const a={instantMs:Date.parse('2026-11-08T10:00Z'),height:1,kind:'high'};return !formatTideEvent(a,'Europe/Lisbon',false).includes('Nov') && formatTideEvent(a,'Europe/Lisbon',true).includes('Nov')})()")
    rows=[]
    for width in [320,375,390,1280]:
        client.call('Emulation.setDeviceMetricsOverride', {'width':width,'height':900,'deviceScaleFactor':1,'mobile':True})
        for size in [16,20,24]:
            client.evaluate(f"textSizeSlider.value='{size}';textSizeSlider.dispatchEvent(new Event('input'))")
            wait_for(client,f"appState.settings.fontSize==={size}")
            client.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            row=client.evaluate('''(()=>({width:innerWidth,content:document.documentElement.scrollWidth,
                controls:[...document.querySelectorAll('.forecast-chart-controls')].map(e=>({width:e.clientWidth,scroll:e.scrollWidth})),
                conditions:document.getElementById('dashboardCurrentConditions').scrollWidth, offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>screen.width+2 && e.getBoundingClientRect().width>0).slice(0,12).map(e=>[e.id,e.tagName,e.getBoundingClientRect().right,getComputedStyle(e).fontSize])}))()''')
            rows.append((width,size,row))
            if row['content']>width:
                image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True})
                Path('/tmp/praias-overflow.png').write_bytes(base64.b64decode(image['data']))
            assert row['content']<=width,rows[-1]
            assert all(c['scroll']<=c['width']+1 for c in row['controls']),rows[-1]
        if width==320:
            client.evaluate("textSizeSlider.value='16';textSizeSlider.dispatchEvent(new Event('input'))")
            assert client.evaluate("(()=>{const e=document.querySelector('[data-dashboard-reading=aqi]');return Math.abs(e.children[0].getBoundingClientRect().bottom-e.children[1].getBoundingClientRect().bottom)<6})()"), 'AQI wraps on SE'
            image=client.call('Page.captureScreenshot', {'format':'png','captureBeyondViewport':True})
            Path('/tmp/praias-dashboard-320.png').write_bytes(base64.b64decode(image['data']))
    assert client.evaluate('previewErrors.length===0'),client.evaluate('previewErrors')
    print('PASS: dashboard warning disclosure, cloud/sun, fog suppression, transits, dry/missing/manual rain behavior, synchronized controls, day icons, font migration and 12 viewport/font layouts',flush=True)
    print(rows,flush=True)
