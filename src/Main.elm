port module Main exposing (main)

import Browser
import Browser.Dom as Dom
import Flowers
import Flowers.Brand as Brand
import Flowers.Button as Button
import Flowers.SectionNav as SectionNav
import Flowers.TopBar as TopBar
import Greeting
import Html exposing (Html, div, text)
import Html.Attributes exposing (attribute, class)
import Html.Events exposing (onClick)
import PansyMark
import Shell
import Task
import Welcome


port themeChanged : String -> Cmd msg


port sectionSelected : Int -> Cmd msg


port goHome : () -> Cmd msg


port sectionLabels : (List String -> msg) -> Sub msg


port sectionRequested : (Int -> msg) -> Sub msg


port welcomed : (() -> msg) -> Sub msg


port begin : () -> Cmd msg


port heading : ({ greeting : String, today : String, lede : String } -> msg) -> Sub msg


port closeMore : (() -> msg) -> Sub msg


port selectFromArrow : (Int -> msg) -> Sub msg


type alias Flags =
    { theme : String
    , welcomed : Bool
    , section : Int
    , labels : List String
    , greeting : String
    , today : String
    , lede : String
    }


type alias Model =
    { theme : String
    , welcomed : Bool
    , section : Int
    , labels : List String
    , moreOpen : Bool
    , greeting : String
    , today : String
    , lede : String
    }


type Msg
    = ToggleTheme
    | GoHome
    | ToggleMore
    | SelectTab Int
    | SelectFromArrow Int
    | CloseMore
    | LabelsArrived (List String)
    | SectionRequested Int
    | Welcomed
    | Begin
    | HeadingArrived { greeting : String, today : String, lede : String }
    | Focused (Result Dom.Error ())


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }


init : Flags -> ( Model, Cmd Msg )
init flags =
    ( { theme = normalizeTheme flags.theme
      , welcomed = flags.welcomed
      , section = flags.section
      , labels = flags.labels
      , moreOpen = False
      , greeting = flags.greeting
      , today = flags.today
      , lede = flags.lede
      }
    , Cmd.none
    )


normalizeTheme : String -> String
normalizeTheme theme =
    if theme == "light" then
        "light"

    else
        "dark"


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        ToggleTheme ->
            let
                next =
                    if model.theme == "dark" then
                        "light"

                    else
                        "dark"
            in
            ( { model | theme = next }, themeChanged next )

        GoHome ->
            ( { model | section = 0, moreOpen = False, welcomed = True }
            , Cmd.batch [ goHome (), sectionSelected 0 ]
            )

        ToggleMore ->
            ( { model | moreOpen = not model.moreOpen }, Cmd.none )

        SelectTab index ->
            ( { model | section = index, moreOpen = False }
            , Cmd.batch [ sectionSelected index, focusAfterClick index ]
            )

        SelectFromArrow index ->
            ( { model | section = index }, sectionSelected index )

        CloseMore ->
            ( { model | moreOpen = False }, focusMore )

        LabelsArrived labels ->
            ( { model | labels = labels }, Cmd.none )

        SectionRequested index ->
            ( { model | section = index, moreOpen = False }, sectionSelected index )

        Welcomed ->
            ( { model | welcomed = True }, Cmd.none )

        Begin ->
            ( { model | welcomed = True }, begin () )

        HeadingArrived next ->
            ( { model | greeting = next.greeting, today = next.today, lede = next.lede }, Cmd.none )

        Focused _ ->
            ( model, Cmd.none )


focusAfterClick : Int -> Cmd Msg
focusAfterClick index =
    if Shell.restoresFocus False index then
        focusMore

    else
        Cmd.none


focusMore : Cmd Msg
focusMore =
    Task.attempt Focused (Dom.focus "more-toggle")


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ sectionLabels LabelsArrived
        , sectionRequested SectionRequested
        , welcomed (\_ -> Welcomed)
        , heading HeadingArrived
        , closeMore (\_ -> CloseMore)
        , selectFromArrow SelectFromArrow
        ]


view : Model -> Html Msg
view model =
    div [ class "shell-slot" ]
        [ TopBar.view [ attribute "data-flowers" Flowers.name ]
            [ Brand.view
                { onPress = GoHome
                , mark = PansyMark.view
                , kicker = "Ophelia's"
                , title = "Pansies"
                }
            , if model.welcomed then
                sectionNav model

              else
                text ""
            , Button.theme { dark = model.theme == "dark", onPress = ToggleTheme }
            ]
        , if model.welcomed then
            Greeting.view { greeting = model.greeting, today = model.today, lede = model.lede }

          else
            Welcome.view Begin
        ]


sectionNav : Model -> Html Msg
sectionNav model =
    let
        indexed =
            List.indexedMap Tuple.pair model.labels
    in
    SectionNav.bar
        [ attribute "role" "tablist"
        , attribute "aria-label" "Check-ins"
        ]
        (List.map (tab model.section) (List.take Shell.primaryCount indexed)
            ++ [ SectionNav.more
                    { open = model.moreOpen
                    , current = model.section >= Shell.primaryCount
                    , toggleId = "more-toggle"
                    , panelId = "more-panel"
                    , onToggle = ToggleMore
                    , items = List.map (tab model.section) (List.drop Shell.primaryCount indexed)
                    }
               ]
        )


tab : Int -> ( Int, String ) -> Html Msg
tab current ( index, label ) =
    SectionNav.tab
        { label = label
        , short = Just (Shell.shortLabel index label)
        , current = current == index
        , attrs =
            [ attribute "role" "tab"
            , attribute "id" ("tab-" ++ String.fromInt index)
            , attribute "aria-controls" ("tabpanel-" ++ String.fromInt index)
            , attribute "aria-selected"
                (if current == index then
                    "true"

                 else
                    "false"
                )
            , onClick (SelectTab index)
            ]
        }
