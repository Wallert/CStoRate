const assert = require('node:assert/strict');
const { createTestEnvironment } = require('../harness');

async function runEditorTests(reporter) {
    reporter.startSuite('Editor history and draft ownership');
    await reporter.test('Undo/redo preserves card order, tier edits, deletion and clearing', () => {
        const { app, helpers } = createTestEnvironment();
        const snapshot = () => JSON.stringify(app.boardSnapshot());
        const states = [snapshot()];
        const edit = fn => { fn(); states.push(snapshot()); };
        edit(() => app.addGameToPool('1','One',''));
        edit(() => app.addGameToPool('2','Two',''));
        edit(() => app.moveGameToDestination('2','pool','pool','1'));
        edit(() => app.moveGameToDestination('1','pool','tier-s'));
        edit(() => app.moveGameToDestination('2','pool','tier-s'));
        edit(() => app.deleteGame('1','tier-s'));
        edit(() => app.moveRowOrder(0,1));
        edit(() => app.addNewTier());
        edit(() => {
            app.openTierEditModal('tier-s');
            app.dom.editTierLabel.value = 'New';
            app.dom.customColorPicker.value = '#123456';
            app.saveTierRowSettings();
        });
        edit(() => app.clearTiers());
        edit(() => app.deleteTierRow('tier-s'));
        for (let i = states.length-2; i >= 0; i--) {
            helpers.click('#btn-undo');
            assert.equal(snapshot(), states[i]);
        }
        for (const expected of states.slice(1)) {
            helpers.click('#btn-redo');
            assert.equal(snapshot(),expected);
        }
    });

    await reporter.test('Reset and history preserve library identity and preferences', () => {
        const { app, helpers } = createTestEnvironment();
        app.addGameToPool('1','One','');
        app.saveActiveList();
        const id = app.state.id;
        app.updateCardStyle('vertical');
        app.updateCardSize('large');
        app.fullResetBoard();
        assert.equal(app.state.id,null);
        helpers.click('#btn-undo');
        assert.equal(app.state.id,id);
        assert.equal(app.state.pool.length,1);
        assert.equal(app.state.cardStyle,'vertical');
        helpers.click('#btn-undo');
        assert.equal(app.state.pool.length,0);
        assert.equal(app.state.id,id);
        assert.equal(app.state.cardSize,'large');
        helpers.click('#btn-redo');
        helpers.click('#btn-redo');
        assert.equal(app.state.id,null);
        assert.equal(app.state.pool.length,0);
        app.loadSavedList(id);
        assert.equal(app.past.length + app.future.length,0);
    });

    await reporter.test('History stays within 50 entries and 8 million UTF-16 code units', () => {
        const { app } = createTestEnvironment();
        for (let i = 0; i < 60; i++) {
            app.recordEdit();
            app.state.listTitle = String(i);
        }
        assert.equal(app.past.length,50);
        app.state.pool = [{ id:'1', name:'Game', image:'A'.repeat(1500000) }];
        for (let i = 0; i < 10; i++) {
            app.recordEdit();
            app.state.listTitle = 'Big ' + i;
        }
        assert(app.past.length > 0);
        assert(app.past.reduce((sum, item) => sum + item.json.length,0) <= 8*1024*1024);
    });

    await reporter.test('1000 games survive a move, undo and reload', () => {
        const { app, helpers } = createTestEnvironment();
        app.state.pool = Array.from({length:1000}, (_, i) => ({ id:String(i+1),name:'Game '+i,image:'',source:'steam' }));
        app.moveGameToDestination('1','pool','tier-a');
        assert.equal(app.state.pool.length,999);
        helpers.click('#btn-undo');
        const reloaded = createTestEnvironment(helpers.getStorage());
        assert.equal(reloaded.app.state.pool.length,1000);
        assert.equal(reloaded.app.state.pool[0].id,'1');
    });

    await reporter.test('Legacy autosave and recovery still work after an upgrade', () => {
        const draft = {listTitle:'Old',pool:[],tiers:[]};
        const {app} = createTestEnvironment({
            steam_tier_master_autosave: JSON.stringify(draft),
            steam_tier_master_recovery: JSON.stringify({...draft,listTitle:'Earlier'})
        });
        assert.equal(app.state.listTitle,'Old');
        app.restorePreviousBoard();
        assert.equal(app.state.listTitle,'Earlier');
        app.restorePreviousBoard();
        assert.equal(app.state.listTitle,'Old');
    });

    await reporter.test('Stale editors without storage events detect conflicts on save and delete', () => {
        const sharedStorage = {};
        const a = createTestEnvironment({}, {sharedStorage}).app;
        a.saveActiveList();
        const b = createTestEnvironment({}, {sharedStorage}).app;
        a.addGameToPool('1','One','');
        a.saveActiveList();
        b.deleteSavedList(a.state.id);
        b.saveActiveList();
        assert.equal(b.activeModal.id,'conflict-modal');
        const c = createTestEnvironment({}, {sharedStorage}).app;
        assert.equal(c.state.savedLists[0].pool[0].id,'1');
        assert.equal(c.state.savedLists[0].revision,2);
    });
}

module.exports = { runEditorTests };
