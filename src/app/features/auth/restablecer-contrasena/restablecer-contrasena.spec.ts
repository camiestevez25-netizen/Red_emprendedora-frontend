import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RestablecerContrasena } from './restablecer-contrasena';

describe('RestablecerContrasena', () => {
  let component: RestablecerContrasena;
  let fixture: ComponentFixture<RestablecerContrasena>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RestablecerContrasena],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RestablecerContrasena);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('se crea', () => {
    expect(component).toBeTruthy();
  });
});